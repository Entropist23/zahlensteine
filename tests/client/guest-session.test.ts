import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { GuestSession, type SessionState } from '../../src/client/guest-session';
import { HostRoom } from '../../src/host/host-room';
import { MemoryNetwork } from '../../src/net/memory-transport';
import type { Connection, GuestTransport } from '../../src/net/transport';
import { MemoryStore, seeded } from '../helpers';

const flush = () => vi.advanceTimersByTimeAsync(0);
let net: MemoryNetwork;
let sessions: GuestSession[];

beforeEach(() => {
  vi.useFakeTimers();
  net = new MemoryNetwork();
  sessions = [];
});
afterEach(() => {
  sessions.forEach((s) => s.stop());
  vi.useRealTimers();
});

async function openRoom() {
  let n = 0;
  const room = new HostRoom({
    transport: net.host(), store: new MemoryStore(), rng: seeded(3), randomId: () => `id-${++n}`,
    roomId: 'raum', hostName: 'Anna', turnSeconds: 60,
  });
  await room.open();
  return room;
}

class Player {
  state!: SessionState;
  session: GuestSession;
  constructor(transport: GuestTransport, readonly store = new MemoryStore(), seat?: string) {
    this.session = new GuestSession({ transport, store, roomId: 'raum', ...(seat ? { seat } : {}) });
    this.session.onChange((s) => (this.state = s));
    sessions.push(this.session);
  }
  async start(name?: string) {
    this.session.start();
    await flush();
    if (name) this.session.join(name);
    await flush();
    return this;
  }
}
const guest = (store?: MemoryStore) => new Player(net.guest(), store);

/** Verbindung, die nur mitschreibt. */
function recorder() {
  const sent: { type: string; [k: string]: unknown }[] = [];
  let receive: (m: unknown) => void = () => {};
  let connects = 0;
  const conn: Connection = {
    send: (m) => void sent.push(m as { type: string }),
    close: () => {},
    onMessage: (cb) => void (receive = cb),
    onClose: () => {},
  };
  const transport: GuestTransport = { connect: async () => (connects++, conn) };
  return { sent, transport, receive: (m: unknown) => receive(m), connects: () => connects };
}

describe('Beitritt', () => {
  test('fragt nach dem Namen und verbindet', async () => {
    await openRoom();
    const p = await guest().start();
    expect(p.state.status).toBe('need-name');
    p.session.join('Ben');
    await flush();
    expect(p.state.status).toBe('connected');
    expect(p.state.view!.players.map((x) => x.name)).toEqual(['Anna', 'Ben']);
  });
  test('gespeicherter Platz erspart die Namensfrage', async () => {
    await openRoom();
    const p = await guest().start('Ben');
    p.session.stop();
    const again = await guest(p.store).start();
    expect(again.state.status).toBe('connected');
    expect(again.state.view!.you).toBe(p.state.view!.you);
  });
});

describe('Störungen', () => {
  test('verbindet nach Abbruch von selbst neu', async () => {
    await openRoom();
    const p = await guest().start('Ben');
    net.dropAll();
    await flush();
    expect(p.state.status).toBe('reconnecting');
    expect(p.state.view).not.toBeNull();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(p.state.status).toBe('connected');
  });
  test('wartet auf den Gastgeber', async () => {
    const p = await guest().start();
    expect(p.state).toMatchObject({ status: 'connecting', problem: 'host-unavailable' });
    await openRoom();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(p.state).toMatchObject({ status: 'need-name', problem: null });
  });
  test('Funkstille führt zu neuem Versuch', async () => {
    const r = recorder();
    await new Player(r.transport).start();
    await vi.advanceTimersByTimeAsync(25_000);
    expect(r.connects()).toBe(2);
  });
  test.each(['replaced', 'removed', 'ended', 'full', 'version'])('nach closed: %s keine weiteren Versuche', async (reason) => {
    const r = recorder();
    const p = await new Player(r.transport).start();
    r.receive({ type: 'closed', reason });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(p.state).toMatchObject({ status: 'closed', closeReason: reason });
    expect(r.connects()).toBe(1);
  });
  test('zweiter Tab übernimmt, der erste gibt auf', async () => {
    await openRoom();
    const first = await guest().start('Ben');
    const second = await guest(first.store).start();
    await vi.advanceTimersByTimeAsync(30_000);
    expect([first.state.status, first.state.closeReason, second.state.status]).toEqual(['closed', 'replaced', 'connected']);
  });
});

async function playing() {
  const r = recorder();
  const p = await new Player(r.transport).start('Ben');
  const view = {
    you: 'b', hostId: 'a', phase: 'playing', players: [], currentId: 'b', turnNumber: 4, table: [], draft: null,
    rack: [1], poolCount: 1, msLeft: null, paused: false, result: null,
  };
  r.receive({ type: 'view', view });
  r.sent.length = 0;
  return { r, p };
}

describe('Züge', () => {
  test('Entwürfe werden gebündelt, der letzte kommt an', async () => {
    const { r, p } = await playing();
    for (let i = 0; i < 10; i++) p.session.sendDraft([[i]]);
    await vi.advanceTimersByTimeAsync(200);
    expect(r.sent.length).toBeLessThanOrEqual(2);
    expect(r.sent.at(-1)).toEqual({ type: 'draft', turn: 4, table: [[9]] });
  });
  test('play und draw verwerfen wartende Entwürfe', async () => {
    const { r, p } = await playing();
    p.session.sendDraft([[1]]);
    p.session.sendDraft([[2]]);
    p.session.play([[3]]);
    p.session.sendDraft([[4]]);
    p.session.draw();
    await vi.advanceTimersByTimeAsync(500);
    expect(r.sent.at(-1)).toEqual({ type: 'draw', turn: 4 });
    expect(JSON.stringify(r.sent)).not.toContain('[[2]]');
  });
  test('Ablehnung wird gemeldet', async () => {
    const { r, p } = await playing();
    r.receive({ type: 'reject', reason: 'invalid-set' });
    expect(p.state.reject?.reason).toBe('invalid-set');
  });
  test('Gastgeber und Gast wechseln sich ab', async () => {
    const room = await openRoom();
    const anna = await new Player(room.localTransport(), new MemoryStore(), room.hostSeat).start();
    const ben = await guest().start('Ben');
    room.startGame();
    await flush();
    for (let i = 0; i < 4; i++) {
      const { currentId, you, poolCount } = anna.state.view!;
      (currentId === you ? anna : ben).session.draw();
      await flush();
      expect(ben.state.view!.poolCount).toBe(poolCount - 1);
      expect(ben.state.view!.currentId).not.toBe(currentId);
    }
    expect(anna.store.data.size).toBe(0);
  });
});
