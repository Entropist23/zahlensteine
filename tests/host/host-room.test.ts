import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { HostRoom, type AdminState, type TurnSeconds } from '../../src/host/host-room';
import { SAVE_KEY, type HostSave } from '../../src/host/save';
import { MemoryNetwork } from '../../src/net/memory-transport';
import { PROTOCOL_VERSION, type ClientMessage, type HostMessage, type PlayerView } from '../../src/net/protocol';
import type { Connection } from '../../src/net/transport';
import type { TileId } from '../../src/rules/tiles';
import { J, MemoryStore, seeded, t } from '../helpers';

const red456 = [t('red', 4), t('red', 5), t('red', 6)];
const flush = () => vi.advanceTimersByTimeAsync(0);

class Client {
  log: HostMessage[] = [];
  closed = false;
  constructor(readonly conn: Connection) {
    conn.onMessage((m) => this.log.push(m as HostMessage));
    conn.onClose(() => (this.closed = true));
  }
  async send(msg: ClientMessage | object) {
    this.conn.send(msg);
    await flush();
  }
  hello = (name: string, seat: string | null = null) => this.send({ type: 'hello', v: PROTOCOL_VERSION, name, seat, mixed: true });
  get view(): PlayerView {
    return this.log.filter((m) => m.type === 'view').at(-1)!.view;
  }
  get seat(): string {
    return this.log.filter((m) => m.type === 'welcome').at(-1)!.seat;
  }
  get closeReason() {
    return this.log.find((m) => m.type === 'closed')?.reason;
  }
  rejects = () => this.log.filter((m) => m.type === 'reject').map((m) => m.reason);
  types = () => this.log.map((m) => m.type);
}

let net: MemoryNetwork;
let store: MemoryStore;
let counter: number;
let admin: AdminState;
const randomId = () => `id-${++counter}`;

beforeEach(() => {
  vi.useFakeTimers();
  net = new MemoryNetwork();
  store = new MemoryStore();
  counter = 0;
  admin = { waiting: [], freeSeats: [] };
});
afterEach(() => vi.useRealTimers());

const common = () => ({ transport: net.host(), store, rng: seeded(7), randomId });

async function openRoom(turnSeconds: TurnSeconds = 60, restored?: HostRoom) {
  const room = restored ?? new HostRoom({ ...common(), roomId: 'raum', hostName: 'Anna', turnSeconds });
  room.onAdmin((a) => (admin = a));
  await room.open();
  const host = new Client(await room.localTransport().connect(room.roomId));
  await host.hello('', room.hostSeat);
  return { room, host };
}
async function join(name: string, seat: string | null = null) {
  const c = new Client(await net.guest().connect('raum'));
  await c.hello(name, seat);
  return c;
}

/** Startet eine Partie mit festgelegten Brettern; der Gastgeber ist am Zug. */
async function rigged(o: { racks: TileId[][]; melded?: boolean; pool?: TileId[]; turnSeconds?: TurnSeconds }) {
  const first = await openRoom(o.turnSeconds === undefined ? 60 : o.turnSeconds);
  const seats: string[] = [];
  for (const name of ['Ben', 'Cem', 'Dana'].slice(0, o.racks.length - 1)) seats.push((await join(name)).seat);
  first.room.startGame();
  await flush();
  const save = JSON.parse(store.getItem(SAVE_KEY)!) as HostSave;
  const game = save.game!;
  game.players.forEach((p, i) => Object.assign(p, { rack: o.racks[i], hasMelded: o.melded ?? true }));
  game.currentId = game.players[0]!.id;
  game.table = [red456];
  const used = new Set([...o.racks.flat(), ...red456]);
  const rest = Array.from({ length: 106 }, (_, i) => i).filter((id) => !used.has(id));
  game.pool = o.pool ?? rest;
  game.removed = o.pool ? rest.filter((id) => !o.pool!.includes(id)) : [];
  save.turnLeft = (o.melded ?? true) && save.turnSeconds ? save.turnSeconds * 1000 : null;
  net.dropAll();
  await flush();
  store.setItem(SAVE_KEY, JSON.stringify(save));
  const { room, host } = await openRoom(60, HostRoom.restore(common())!);
  const guests: Client[] = [];
  for (const seat of seats) guests.push(await join('', seat));
  return { room, host, guests, seats };
}
const racks2 = [[t('red', 3), t('blue', 1)], [t('blue', 9), t('blue', 10)]];
const racks3 = [...racks2, [t('blue', 11)]];

describe('Beitritt', () => {
  test('vier Plätze, der fünfte Gast kommt nicht hinein', async () => {
    const { host } = await openRoom();
    for (const n of ['Ben', 'Cem', 'Dana']) await join(n);
    expect(host.view).toMatchObject({ phase: 'lobby', rack: [], you: host.view.hostId });
    expect(host.view.players.map((p) => p.name)).toEqual(['Anna', 'Ben', 'Cem', 'Dana']);
    expect((await join('Eva')).closeReason).toBe('full');
  });
  test('fremde Version', async () => {
    await openRoom();
    const c = new Client(await net.guest().connect('raum'));
    await c.send({ type: 'hello', v: 99 });
    expect(c.closeReason).toBe('version');
  });
  test('allein startet nichts', async () => {
    const { room, host } = await openRoom();
    room.startGame();
    await flush();
    expect(host.view.phase).toBe('lobby');
  });
  test('Entfernen im Warteraum', async () => {
    const { room, host } = await openRoom();
    const ben = await join('Ben');
    room.removePlayer(ben.view.you);
    await flush();
    expect(ben.closeReason).toBe('removed');
    expect(host.view.players.length).toBe(1);
  });
  test('der Gastgeber kann sich nicht selbst entfernen', async () => {
    const { room, host } = await openRoom();
    room.removePlayer(host.view.you);
    await flush();
    expect(host.closeReason).toBeUndefined();
  });
});

describe('Namen', () => {
  test('werden gekürzt und unterscheidbar gemacht', async () => {
    const { host } = await openRoom();
    await join('  Anna ');
    await join('x'.repeat(50));
    await join('Anna');
    expect(host.view.players.map((p) => p.name)).toEqual(['Anna', 'Anna 2', 'x'.repeat(20), 'Anna 3']);
  });
  test('leerer Name wird nachgefragt', async () => {
    await openRoom();
    const c = await join('   ');
    expect(c.types()).toEqual(['need-name']);
    await c.hello('Ben');
    expect(c.view.players.length).toBe(2);
  });
});

test('Geheimhaltung: niemand erhält fremde Steine, Vorrat oder Platzkennungen', async () => {
  const { room, host } = await openRoom();
  const ben = await join('Ben');
  const cem = await join('Cem');
  room.startGame();
  await flush();
  const seen = JSON.stringify(ben.log);
  expect(seen).not.toContain(JSON.stringify(host.view.rack));
  expect(seen).not.toContain(JSON.stringify(cem.view.rack));
  expect(seen).not.toContain(`"${cem.seat}"`);
  expect(seen).not.toContain(`"${room.hostSeat}"`);
  expect(seen).not.toContain('"pool"');
  expect(ben.view.rack.length).toBe(14);
  expect(ben.view.players.map((p) => p.tileCount)).toEqual([14, 14, 14]);
  expect(ben.view.poolCount).toBe(64);
});

describe('Züge', () => {
  test('gültiger Zug erreicht alle, ungültiger nur den Absender', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    await host.send({ type: 'play', turn: host.view.turnNumber, table: [red456] });
    expect([host.rejects(), ben!.rejects()]).toEqual([['nothing-played'], []]);
    await host.send({ type: 'play', turn: host.view.turnNumber, table: [[t('red', 3), ...red456]] });
    expect(ben!.view).toMatchObject({ table: [[t('red', 3), ...red456]], currentId: ben!.view.you });
  });
  test('verspätete und doppelte Nachrichten bewirken nichts', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    const turn = host.view.turnNumber;
    host.conn.send({ type: 'draw', turn });
    await host.send({ type: 'draw', turn });
    expect(host.view.rack.length).toBe(3);
    await ben!.send({ type: 'draw', turn: turn + 1 });
    await host.send({ type: 'draw', turn });
    await host.send({ type: 'play', turn, table: [[t('red', 3), ...red456]] });
    expect([host.view.rack.length, host.view.currentId, host.rejects()]).toEqual([3, host.view.you, []]);
  });
  test('Unsinn wird ignoriert', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    await ben!.send({ type: 'play', turn: 1, table: 'x' });
    await ben!.send({ boom: true });
    expect(host.view.players.every((p) => p.connected)).toBe(true);
  });
});

describe('Entwurf', () => {
  test('ist für alle sichtbar', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    const table = [red456, [t('blue', 1)]];
    await host.send({ type: 'draft', turn: host.view.turnNumber, table });
    expect(ben!.view.draft).toEqual(table);
    expect(ben!.view.table).toEqual([red456]);
  });
  test.each([
    ['fremder Stein', [red456, [J]]],
    ['Tischstein fehlt', [red456.slice(0, 2)]],
    ['doppelter Stein', [red456, [t('blue', 1), t('blue', 1)]]],
  ])('abgelehnt: %s', async (_n, table) => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    await host.send({ type: 'draft', turn: host.view.turnNumber, table });
    expect(ben!.view.draft).toBeNull();
  });
  test('nur vom Spieler am Zug', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    await ben!.send({ type: 'draft', turn: host.view.turnNumber, table: [red456, [t('blue', 9)]] });
    expect(host.view.draft).toBeNull();
  });
});

describe('Zugzeit', () => {
  test('läuft vor der ersten Auslage nicht', async () => {
    const { host } = await rigged({ racks: racks2, melded: false });
    expect(host.view.msLeft).toBeNull();
  });
  test('läuft ab und wertet den letzten Entwurf', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    expect(host.view.msLeft).toBe(60_000);
    await host.send({ type: 'draft', turn: host.view.turnNumber, table: [red456, [t('blue', 1)]] });
    for (let i = 0; i < 6; i++) {
      await vi.advanceTimersByTimeAsync(9_000);
      await ben!.send({ type: 'ping' });
    }
    expect(host.view.currentId).toBe(host.view.you);
    await vi.advanceTimersByTimeAsync(6_100);
    expect([host.view.rack.length, host.view.currentId, host.view.draft]).toEqual([5, ben!.view.you, null]);
  });
  test('hält an, solange das Gerät des Gastgebers eingefroren ist', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2 });
    await vi.advanceTimersByTimeAsync(4_000);
    vi.setSystemTime(Date.now() + 90_000);
    await vi.advanceTimersByTimeAsync(1_000);
    ben!.conn.close();
    await flush();
    expect(host.view.currentId).toBe(host.view.you);
    expect(host.view.msLeft).toBeGreaterThan(50_000);
  });
  test('ohne Limit läuft nichts ab', async () => {
    const { host } = await rigged({ racks: racks2, turnSeconds: null });
    expect(host.view.msLeft).toBeNull();
  });
});

describe('Unterbrechung', () => {
  test('Trennung pausiert, Rückkehr setzt mit der Restzeit fort', async () => {
    const { host, guests: [ben], seats } = await rigged({ racks: racks2 });
    await vi.advanceTimersByTimeAsync(10_000);
    ben!.conn.close();
    await flush();
    expect(host.view).toMatchObject({ paused: true, msLeft: 50_000 });
    await host.send({ type: 'draw', turn: host.view.turnNumber });
    expect(host.view.rack.length).toBe(2);
    await vi.advanceTimersByTimeAsync(100_000);
    const back = await join('', seats[0]!);
    expect(back.view).toMatchObject({ paused: false, msLeft: 50_000, rack: racks2[1] });
    await vi.advanceTimersByTimeAsync(5_000);
    await back.send({ type: 'ping' });
    expect(host.view.currentId).toBe(host.view.you);
  });
  test('15 Sekunden Funkstille gelten als Trennung', async () => {
    const { host } = await rigged({ racks: racks2 });
    await vi.advanceTimersByTimeAsync(21_000);
    expect(host.view.paused).toBe(true);
  });
  test('nach einer Zwangspause des Geräts gelten Gäste nicht sofort als getrennt', async () => {
    const { host } = await rigged({ racks: racks2, turnSeconds: null });
    vi.setSystemTime(Date.now() + 60_000);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(host.view.paused).toBe(false);
  });
  test('ping hält die Verbindung und wird beantwortet', async () => {
    const { host, guests: [ben] } = await rigged({ racks: racks2, turnSeconds: null });
    for (let i = 0; i < 6; i++) {
      await vi.advanceTimersByTimeAsync(5_000);
      await ben!.send({ type: 'ping' });
    }
    expect(host.view.paused).toBe(false);
    expect(ben!.types()).toContain('pong');
  });
  test('derselbe Platz doppelt: der neuere übernimmt', async () => {
    const { host, guests: [ben], seats } = await rigged({ racks: racks2 });
    const second = await join('', seats[0]!);
    expect([ben!.closeReason, ben!.closed, host.view.paused]).toEqual(['replaced', true, false]);
    expect(second.view.rack).toEqual(racks2[1]);
  });
  test('neuer Browser: Gastgeber weist den Platz zu', async () => {
    const { room, host, guests: [ben], seats } = await rigged({ racks: racks2 });
    const id = ben!.view.you;
    const again = await join('Ben');
    expect(again.types()).toEqual(['wait-seat']);
    expect(admin.waiting.map((w) => w.name)).toEqual(['Ben']);
    room.assignSeat(admin.waiting[0]!.requestId, id);
    await flush();
    expect(again.types()).toEqual(['wait-seat']); // Platz ist noch besetzt
    ben!.conn.close();
    await flush();
    expect(admin.freeSeats).toEqual([{ playerId: id, name: 'Ben' }]);
    room.assignSeat(admin.waiting[0]!.requestId, id);
    await flush();
    expect(again.view).toMatchObject({ you: id, rack: racks2[1], paused: false });
    expect(admin).toEqual({ waiting: [], freeSeats: [] });
    expect((await join('', seats[0]!)).types()).toEqual(['need-name']);
    expect(host.view.paused).toBe(false);
  });
  test('ohne den Fehlenden weiter', async () => {
    const { room, host, guests: [ben] } = await rigged({ racks: racks3 });
    const id = ben!.view.you;
    ben!.conn.close();
    await flush();
    room.removePlayer(id);
    await flush();
    expect(host.view.paused).toBe(false);
    expect(host.view.players.map((p) => p.active)).toEqual([true, false, true]);
  });
});

describe('Speichern', () => {
  test('restore stellt alles wieder her', async () => {
    const { host, seats } = await rigged({ racks: racks2 });
    const draft = [red456, [t('blue', 1)]];
    await vi.advanceTimersByTimeAsync(10_000);
    await host.send({ type: 'draft', turn: host.view.turnNumber, table: draft });
    net.dropAll();
    await flush();
    const { room, host: again } = await openRoom(60, HostRoom.restore(common())!);
    expect(room.roomId).toBe('raum');
    expect(again.view).toMatchObject({ paused: true, draft, rack: racks2[0], msLeft: 50_000, phase: 'playing' });
    expect((await join('', seats[0]!)).view).toMatchObject({ rack: racks2[1], paused: false });
  });
  test.each(['', 'kaputt', '{}', '{"version":1}', 'null'])('unbrauchbarer Inhalt %j', (text) => {
    store.setItem(SAVE_KEY, text);
    expect(HostRoom.restore(common())).toBeNull();
  });
  test('fehlende Steine gelten als beschädigt', async () => {
    await rigged({ racks: racks2 });
    const save = JSON.parse(store.getItem(SAVE_KEY)!) as HostSave;
    save.game!.pool.pop();
    store.setItem(SAVE_KEY, JSON.stringify(save));
    expect(HostRoom.restore(common())).toBeNull();
  });
  test('Spielabend beenden', async () => {
    const { room, guests: [ben] } = await rigged({ racks: racks2 });
    room.endEvening();
    await flush();
    expect([ben!.closeReason, store.getItem(SAVE_KEY)]).toEqual(['ended', null]);
  });
  test('voller Speicher stoppt das Spiel nicht', async () => {
    const { host } = await rigged({ racks: racks2 });
    store.setItem = () => {
      throw new Error('voll');
    };
    await host.send({ type: 'draw', turn: host.view.turnNumber });
    expect(host.view.rack.length).toBe(3);
  });
});

describe('zweites Fenster des Gastgebers', () => {
  test('das neuere übernimmt den aktuellen Stand, das ältere gibt auf und schreibt nichts mehr', async () => {
    const { host, guests: [ben], seats } = await rigged({ racks: racks2 });
    await host.send({ type: 'draw', turn: host.view.turnNumber });
    const { host: newer } = await openRoom(60, HostRoom.restore(common())!);
    expect(newer.view.rack.length).toBe(3);
    await ben!.send({ type: 'draw', turn: newer.view.turnNumber });
    expect([host.closeReason, ben!.closeReason, ben!.closed]).toEqual(['replaced', undefined, true]);
    const back = await join('', seats[0]!);
    await back.send({ type: 'draw', turn: back.view.turnNumber });
    await vi.advanceTimersByTimeAsync(6_000);
    const save = JSON.parse(store.getItem(SAVE_KEY)!) as HostSave;
    expect(save.game!.players.map((p) => p.rack.length)).toEqual([3, 3]);
  });
});

describe('mehrere Partien', () => {
  test('Punkte summieren sich, Wartende rücken nach', async () => {
    const { room, host, guests: [ben] } = await rigged({ racks: [[t('red', 3)], racks2[1]!] });
    const cem = await join('Cem');
    await host.send({ type: 'play', turn: host.view.turnNumber, table: [[t('red', 3), ...red456]] });
    expect(host.view).toMatchObject({ phase: 'finished', result: { reason: 'rack-empty' }, paused: false });
    expect(ben!.view.players.map((p) => p.total)).toEqual([19, -19, 0]);
    expect(cem.view.players.at(-1)!.name).toBe('Cem');
    room.startGame();
    await flush();
    expect(cem.view).toMatchObject({ phase: 'playing', result: null, poolCount: 64 });
    expect(host.view.players.map((p) => p.total)).toEqual([19, -19, 0]);
  });
});

describe('Regel für Zahlenfolgen', () => {
  const open = async (mixedRuns: boolean) => {
    const room = new HostRoom({ ...common(), roomId: 'raum', hostName: 'Anna', turnSeconds: null, mixedRuns });
    const { host } = await openRoom(null, room);
    return { room, host };
  };
  const guest = async (mixed?: boolean) => {
    const c = new Client(await net.guest().connect('raum'));
    await c.send({ type: 'hello', v: PROTOCOL_VERSION, name: 'Ben', seat: null, mixed });
    return c;
  };
  test('gilt im Warteraum, in der Partie und nach dem Fortsetzen', async () => {
    const { room, host } = await open(true);
    const ben = await guest(true);
    expect([host.view.mixedRuns, ben.view.mixedRuns]).toEqual([true, true]);
    room.startGame();
    await flush();
    const save = JSON.parse(store.getItem(SAVE_KEY)!) as HostSave;
    expect([save.mixedRuns, save.game!.mixedRuns]).toEqual([true, true]);
    const { host: again } = await openRoom(null, HostRoom.restore(common())!);
    expect(again.view.mixedRuns).toBe(true);
  });
  test('ältere App darf bei Originalregeln mitspielen', async () => {
    await open(false);
    expect((await guest()).view.mixedRuns).toBe(false);
  });
  test('ältere App wird bei gemischten Reihen abgewiesen', async () => {
    const { host } = await open(true);
    expect((await guest()).closeReason).toBe('version');
    expect(host.view.players).toHaveLength(1);
  });
});
