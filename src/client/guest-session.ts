import type { MoveError } from '../game/game';
import type { KeyValueStore } from '../host/save';
import {
  PROTOCOL_VERSION, parseHostMessage,
  type ClientMessage, type CloseReason, type HostMessage, type PlayerView,
} from '../net/protocol';
import { ConnectError, type Connection, type ConnectProblem, type GuestTransport } from '../net/transport';
import type { Table } from '../rules/tiles';

export interface SessionState {
  status: 'connecting' | 'need-name' | 'wait-seat' | 'connected' | 'reconnecting' | 'closed';
  problem: ConnectProblem | null;
  view: PlayerView | null;
  closeReason: CloseReason | null;
  reject: { reason: MoveError; at: number } | null;
}

const PING_MS = 5_000;
const MAX_MISSED_PINGS = 3;
const RETRY_MS = 2_000;
const DRAFT_MS = 150;

export const seatKey = (roomId: string) => `zahlensteine.seat.${roomId}`;

/** Sitzung eines Spielers: beitreten, wiederkommen, Züge schicken. */
export class GuestSession {
  private state: SessionState = { status: 'connecting', problem: null, view: null, closeReason: null, reject: null };
  private listener: (s: SessionState) => void = () => {};
  private conn: Connection | null = null;
  private name = '';
  private stopped = true;
  private missedPings = 0;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private draftTimer: ReturnType<typeof setTimeout> | undefined;
  private pendingDraft: ClientMessage | null = null;

  constructor(private readonly o: { transport: GuestTransport; store: KeyValueStore; roomId: string; seat?: string }) {}

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.pingTimer = setInterval(() => this.ping(), PING_MS);
    void this.connect();
  }

  stop(): void {
    this.stopped = true;
    clearInterval(this.pingTimer);
    clearTimeout(this.retryTimer);
    this.dropDraft();
    const conn = this.conn;
    this.conn = null;
    conn?.close();
  }

  join(name: string): void {
    this.name = name;
    if (this.state.status === 'need-name') this.hello();
  }

  sendDraft(table: Table): void {
    const { view } = this.state;
    if (!view) return;
    const msg: ClientMessage = { type: 'draft', turn: view.turnNumber, table };
    if (this.draftTimer) {
      this.pendingDraft = msg;
      return;
    }
    this.send(msg);
    this.draftTimer = setTimeout(() => {
      const pending = this.pendingDraft;
      this.dropDraft();
      if (pending) this.send(pending);
    }, DRAFT_MS);
  }

  play(table: Table): void {
    this.dropDraft();
    if (this.state.view) this.send({ type: 'play', turn: this.state.view.turnNumber, table });
  }

  draw(): void {
    this.dropDraft();
    if (this.state.view) this.send({ type: 'draw', turn: this.state.view.turnNumber });
  }

  onChange(cb: (s: SessionState) => void): void {
    this.listener = cb;
    cb(this.state);
  }

  private update(change: Partial<SessionState>): void {
    this.state = { ...this.state, ...change };
    this.listener(this.state);
  }

  private send(msg: ClientMessage): void {
    this.conn?.send(msg);
  }

  private dropDraft(): void {
    clearTimeout(this.draftTimer);
    this.draftTimer = undefined;
    this.pendingDraft = null;
  }

  private hello(): void {
    const seat = this.o.seat ?? this.o.store.getItem(seatKey(this.o.roomId));
    this.send({ type: 'hello', v: PROTOCOL_VERSION, name: this.name, seat, mixed: true });
  }

  private async connect(): Promise<void> {
    try {
      const conn = await this.o.transport.connect(this.o.roomId);
      if (this.stopped) return conn.close();
      this.conn = conn;
      this.missedPings = 0;
      conn.onMessage((raw) => {
        const msg = parseHostMessage(raw);
        if (this.conn === conn && msg) this.receive(msg);
      });
      conn.onClose(() => this.lost(conn));
      this.hello();
    } catch (error) {
      if (this.stopped) return;
      this.update({ problem: error instanceof ConnectError ? error.problem : 'broker-down' });
      this.retry();
    }
  }

  private retry(): void {
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.connect(), RETRY_MS);
  }

  private lost(conn: Connection): void {
    if (this.stopped || this.conn !== conn) return;
    this.conn = null;
    this.dropDraft();
    this.update({ status: this.state.view ? 'reconnecting' : 'connecting' });
    this.retry();
  }

  private ping(): void {
    const { conn } = this;
    if (!conn) return;
    // Zählt Pings statt Zeit, damit eine vom Gerät angehaltene App nicht als Störung gilt.
    if (this.missedPings >= MAX_MISSED_PINGS) {
      conn.close();
      return this.lost(conn);
    }
    this.missedPings++;
    this.send({ type: 'ping' });
  }

  private receive(msg: HostMessage): void {
    this.missedPings = 0;
    switch (msg.type) {
      case 'pong':
        return;
      case 'welcome':
        if (!this.o.seat) this.store(msg.seat);
        return;
      case 'need-name':
        return this.update({ status: 'need-name', problem: null });
      case 'wait-seat':
        return this.update({ status: 'wait-seat', problem: null });
      case 'view':
        return this.update({ status: 'connected', problem: null, view: msg.view });
      case 'reject':
        return this.update({ reject: { reason: msg.reason, at: Date.now() } });
      case 'closed':
        this.stop();
        if (msg.reason === 'removed' || msg.reason === 'ended') this.o.store.removeItem(seatKey(this.o.roomId));
        return this.update({ status: 'closed', problem: null, closeReason: msg.reason });
    }
  }

  private store(seat: string): void {
    try {
      this.o.store.setItem(seatKey(this.o.roomId), seat);
    } catch {
      // Ohne Speicher weist der Gastgeber den Platz nach einem Neuladen zu.
    }
  }
}
