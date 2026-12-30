import {
  MAX_PLAYERS, MIN_PLAYERS, createGame, drawTile, playTurn, removePlayer, timeOut,
  type GameState, type Outcome, type Rng,
} from '../game/game';
import { memoryPair } from '../net/memory-transport';
import {
  PROTOCOL_VERSION, parseClientMessage,
  type ClientMessage, type CloseReason, type HostMessage, type PlayerInfo, type PlayerView,
} from '../net/protocol';
import type { Connection, GuestTransport, HostTransport } from '../net/transport';
import type { Table } from '../rules/tiles';
import {
  OWNER_KEY, SAVE_KEY, claimSave, loadSave, ownsSave, writeSave,
  type HostSave, type KeyValueStore, type Seat, type TurnSeconds,
} from './save';

export type { KeyValueStore, TurnSeconds } from './save';

export interface AdminState {
  waiting: { requestId: string; name: string }[];
  freeSeats: { playerId: string; name: string }[];
}

interface Deps {
  transport: HostTransport;
  store: KeyValueStore;
  rng: Rng;
  randomId: () => string;
}

interface Client {
  conn: Connection;
  local: boolean;
  lastSeen: number;
  playerId: string | null;
  waiting: { requestId: string; name: string } | null;
}

const SILENCE_MS = 15_000;
const CHECK_MS = 5_000;
const MAX_NAME = 20;
const TICK_MS = 1_000;
/** Längere Lücken heißen: Das Gerät war eingefroren. Sie zählen nicht zur Zugzeit. */
const MAX_TICK_MS = 2 * TICK_MS;

/** Der Raum auf dem Gerät des Gastgebers. Nur er prüft Züge und verteilt den Stand. */
export class HostRoom {
  private clients = new Set<Client>();
  private state: HostSave;
  private adminCb: (a: AdminState) => void = () => {};
  /** Letzter Takt der laufenden Zugzeit; null = steht. */
  private lastTick: number | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | undefined;
  private lastCheck = 0;
  private checkTimer: ReturnType<typeof setInterval> | undefined;
  private ended = false;
  private readonly deps: Deps;
  private readonly owner: string;

  constructor(o: Deps & ({ roomId: string; hostName: string; turnSeconds: TurnSeconds; mixedRuns?: boolean } | { save: HostSave; owner: string })) {
    this.deps = o;
    if ('save' in o) {
      this.state = o.save;
      this.owner = o.owner;
      return;
    }
    this.owner = o.randomId();
    claimSave(o.store, this.owner);
    const host: Seat = { playerId: o.randomId(), token: o.randomId(), name: cleanName(o.hostName) || 'Gastgeber' };
    this.state = {
      version: 1, roomId: o.roomId, hostId: host.playerId, turnSeconds: o.turnSeconds, mixedRuns: o.mixedRuns ?? false,
      seats: [host], totals: {}, game: null, draft: null, turnLeft: null,
    };
  }

  static restore(o: Deps): HostRoom | null {
    // Erst übernehmen, dann lesen: Ein älteres Fenster schreibt danach nichts mehr.
    const owner = o.randomId();
    claimSave(o.store, owner);
    const save = loadSave(o.store);
    return save && new HostRoom({ ...o, save, owner });
  }

  get roomId(): string {
    return this.state.roomId;
  }
  get hostSeat(): string {
    return this.seatOf(this.state.hostId)!.token;
  }

  async open(): Promise<void> {
    this.deps.transport.onConnection((conn) => this.accept(conn, false));
    this.lastCheck = Date.now();
    this.checkTimer = setInterval(() => this.dropSilent(), CHECK_MS);
    this.commit();
    await this.deps.transport.open(this.roomId);
  }

  localTransport(): GuestTransport {
    return {
      connect: async () => {
        const [mine, theirs] = memoryPair();
        this.accept(theirs, true);
        return mine;
      },
    };
  }

  onAdmin(cb: (a: AdminState) => void): void {
    this.adminCb = cb;
    cb(this.adminState());
  }

  startGame(): void {
    if (this.playing || this.state.seats.length < MIN_PLAYERS) return;
    this.state.game = createGame(this.state.seats.map((s) => ({ id: s.playerId, name: s.name })), this.deps.rng, this.state.mixedRuns);
    this.beginTurn();
    this.commit();
  }

  removePlayer(playerId: string): void {
    if (playerId === this.state.hostId || !this.seatOf(playerId)) return;
    this.state.seats = this.state.seats.filter((s) => s.playerId !== playerId);
    const client = this.clientOf(playerId);
    if (client) this.dismiss(client, 'removed');
    if (this.playing) this.applyGame(removePlayer(this.state.game!, playerId));
    this.commit();
  }

  assignSeat(requestId: string, playerId: string): void {
    const client = [...this.clients].find((c) => c.waiting?.requestId === requestId);
    const seat = this.seatOf(playerId);
    if (!client || !seat || this.isConnected(playerId)) return;
    seat.token = this.deps.randomId();
    this.attach(client, seat);
    this.commit();
  }

  /** Gibt auf, wenn ein neueres Fenster das Spiel übernommen hat. */
  checkOwner(): boolean {
    if (this.ended) return false;
    if (ownsSave(this.deps.store, this.owner)) return true;
    this.shutDown();
    for (const client of [...this.clients]) {
      if (client.local) this.dismiss(client, 'replaced');
      // Gäste erfahren keinen Grund, damit sie sich mit dem neuen Fenster verbinden.
      else client.conn.close();
    }
    this.clients.clear();
    this.deps.transport.close();
    return false;
  }

  private shutDown(): void {
    this.ended = true;
    this.stopClock();
    clearInterval(this.checkTimer);
  }

  endEvening(): void {
    if (!this.checkOwner()) return;
    this.shutDown();
    for (const client of [...this.clients]) this.dismiss(client, 'ended');
    this.deps.store.removeItem(SAVE_KEY);
    this.deps.store.removeItem(OWNER_KEY);
    this.deps.transport.close();
  }

  // --- Verbindungen ---

  private accept(conn: Connection, local: boolean): void {
    const client: Client = { conn, local, lastSeen: Date.now(), playerId: null, waiting: null };
    this.clients.add(client);
    conn.onMessage((raw) => {
      if (!this.clients.has(client)) return;
      client.lastSeen = Date.now();
      const msg = parseClientMessage(raw);
      if (msg) this.handle(client, msg);
    });
    conn.onClose(() => {
      if (this.clients.delete(client) && !this.ended) this.commit();
    });
  }

  private send(client: Client, msg: HostMessage): void {
    client.conn.send(msg);
  }

  private dismiss(client: Client, reason: CloseReason): void {
    this.clients.delete(client);
    this.send(client, { type: 'closed', reason });
    client.conn.close();
  }

  private dropSilent(): void {
    const now = Date.now();
    const wasFrozen = now - this.lastCheck > 2 * CHECK_MS;
    this.lastCheck = now;
    // Hat Android die App angehalten, konnten auch keine Nachrichten ankommen.
    if (wasFrozen) for (const client of this.clients) client.lastSeen = now;
    const limit = now - SILENCE_MS;
    const silent = [...this.clients].filter((c) => !c.local && c.lastSeen < limit);
    for (const client of silent) {
      this.clients.delete(client);
      client.conn.close();
    }
    if (silent.length) this.commit();
  }

  private handle(client: Client, msg: ClientMessage): void {
    if (msg.type === 'ping') this.send(client, { type: 'pong' });
    else if (msg.type === 'hello') this.hello(client, msg);
    else if (client.playerId) this.move(client, client.playerId, msg);
  }

  private hello(client: Client, msg: Extract<ClientMessage, { type: 'hello' }>): void {
    // Eine ältere App hielte gemischte Reihen für ungültig.
    if (msg.v !== PROTOCOL_VERSION || (this.state.mixedRuns && !msg.mixed)) return this.dismiss(client, 'version');
    if (client.playerId || client.waiting) return;

    const known = msg.seat !== null && this.state.seats.find((s) => s.token === msg.seat);
    if (known) {
      this.attach(client, known);
      return this.commit();
    }
    const name = cleanName(msg.name);
    if (!name) return this.send(client, { type: 'need-name' });
    if (this.playing) {
      client.waiting = { requestId: this.deps.randomId(), name };
      this.send(client, { type: 'wait-seat' });
    } else {
      this.seatNew(client, name);
    }
    this.commit();
  }

  private seatNew(client: Client, name: string): void {
    if (this.state.seats.length >= MAX_PLAYERS) return this.dismiss(client, 'full');
    const seat: Seat = { playerId: this.deps.randomId(), token: this.deps.randomId(), name: this.uniqueName(name) };
    this.state.seats.push(seat);
    this.attach(client, seat);
  }

  private attach(client: Client, seat: Seat): void {
    const previous = this.clientOf(seat.playerId);
    if (previous) this.dismiss(previous, 'replaced');
    client.playerId = seat.playerId;
    client.waiting = null;
    this.send(client, { type: 'welcome', seat: seat.token });
  }

  private uniqueName(name: string): string {
    const taken = new Set(this.state.seats.map((s) => s.name));
    let result = name;
    for (let n = 2; taken.has(result); n++) result = `${name.slice(0, MAX_NAME - 2)} ${n}`;
    return result;
  }

  // --- Spiel ---

  private get playing(): boolean {
    return this.state.game !== null && this.state.game.result === null;
  }

  private move(client: Client, playerId: string, msg: Extract<ClientMessage, { turn: number }>): void {
    const { game } = this.state;
    // Verspätete Nachrichten gehören zu einem früheren Zug und bewirken nichts.
    if (!game || !this.playing || this.isPaused() || msg.turn !== game.turnNumber) return;

    if (msg.type === 'draft') {
      if (playerId !== game.currentId || !this.isPossibleDraft(game, msg.table)) return;
      this.state.draft = msg.table;
      return this.commit();
    }
    const outcome: Outcome = msg.type === 'play' ? playTurn(game, playerId, msg.table) : drawTile(game, playerId);
    if (!outcome.ok) return this.send(client, { type: 'reject', reason: outcome.reason });
    this.applyGame(outcome.state);
    this.commit();
  }

  private isPossibleDraft(game: GameState, draft: Table): boolean {
    const tiles = draft.flat();
    const unique = new Set(tiles);
    const allowed = new Set([...game.table.flat(), ...game.players.find((p) => p.id === game.currentId)!.rack]);
    return unique.size === tiles.length && tiles.every((id) => allowed.has(id)) && game.table.flat().every((id) => unique.has(id));
  }

  private applyGame(next: GameState): void {
    const previous = this.state.game;
    this.state.game = next;
    if (next.turnNumber !== previous?.turnNumber || next.result) this.beginTurn();
    if (!next.result || previous?.result) return;
    for (const [id, points] of Object.entries(next.result.points)) {
      this.state.totals[id] = (this.state.totals[id] ?? 0) + points;
    }
    for (const client of [...this.clients]) if (client.waiting) this.seatNew(client, client.waiting.name);
  }

  private beginTurn(): void {
    this.stopClock();
    const { game, turnSeconds } = this.state;
    const me = game?.players.find((p) => p.id === game.currentId);
    this.state.draft = null;
    this.state.turnLeft = this.playing && turnSeconds && me?.hasMelded ? turnSeconds * 1000 : null;
  }

  // --- Zugzeit ---

  private stopClock(): void {
    this.state.turnLeft = this.msLeft();
    this.lastTick = null;
    clearTimeout(this.turnTimer);
  }

  private msLeft(): number | null {
    const { turnLeft } = this.state;
    if (turnLeft === null || this.lastTick === null) return turnLeft;
    return Math.max(0, turnLeft - Math.min(Date.now() - this.lastTick, MAX_TICK_MS));
  }

  private syncClock(): void {
    const shouldRun = this.state.turnLeft !== null && this.playing && !this.isPaused();
    if (!shouldRun) return this.stopClock();
    if (this.lastTick === null) this.tick();
  }

  private tick(): void {
    const left = this.msLeft()!;
    if (left <= 0) return this.onTimeUp();
    this.state.turnLeft = left;
    this.lastTick = Date.now();
    this.turnTimer = setTimeout(() => this.tick(), Math.min(TICK_MS, left));
  }

  private onTimeUp(): void {
    const { game, draft } = this.state;
    if (!game) return;
    const outcome = timeOut(game, game.currentId, draft);
    if (outcome.ok) this.applyGame(outcome.state);
    this.commit();
  }

  // --- Stand verteilen ---

  /** Nach jeder Änderung: Uhr anpassen, speichern, alle informieren. */
  private commit(): void {
    if (!this.checkOwner()) return;
    this.syncClock();
    writeSave(this.deps.store, { ...this.state, turnLeft: this.msLeft() });
    for (const client of this.clients) {
      if (client.playerId) this.send(client, { type: 'view', view: this.viewFor(client.playerId) });
    }
    this.adminCb(this.adminState());
  }

  private viewFor(you: string): PlayerView {
    const { game, hostId, draft } = this.state;
    return {
      you,
      hostId,
      phase: !game ? 'lobby' : game.result ? 'finished' : 'playing',
      players: this.playerInfos(),
      currentId: game?.currentId ?? null,
      turnNumber: game?.turnNumber ?? 0,
      table: game?.table ?? [],
      draft,
      rack: game?.players.find((p) => p.id === you)?.rack ?? [],
      poolCount: game?.pool.length ?? 0,
      msLeft: this.msLeft(),
      paused: this.isPaused(),
      result: game?.result ?? null,
      mixedRuns: this.state.mixedRuns ?? false,
    };
  }

  private playerInfos(): PlayerInfo[] {
    const inGame = this.state.game?.players ?? [];
    const late = this.state.seats.filter((s) => !inGame.some((p) => p.id === s.playerId));
    const extra = (id: string) => ({ connected: this.isConnected(id), total: this.state.totals[id] ?? 0 });
    return [
      ...inGame.map((p) => ({
        id: p.id, name: p.name, tileCount: p.rack.length, hasMelded: p.hasMelded, active: p.active, ...extra(p.id),
      })),
      ...late.map((s) => ({ id: s.playerId, name: s.name, tileCount: 0, hasMelded: false, active: true, ...extra(s.playerId) })),
    ];
  }

  private isPaused(): boolean {
    return this.playing && this.state.game!.players.some((p) => p.active && !this.isConnected(p.id));
  }
  private isConnected(playerId: string): boolean {
    return playerId === this.state.hostId || this.clientOf(playerId) !== undefined;
  }
  private clientOf(playerId: string): Client | undefined {
    return [...this.clients].find((c) => c.playerId === playerId);
  }
  private seatOf(playerId: string): Seat | undefined {
    return this.state.seats.find((s) => s.playerId === playerId);
  }

  private adminState(): AdminState {
    const waiting = [...this.clients].flatMap((c) => (c.waiting ? [c.waiting] : []));
    const free = this.playing ? this.state.seats.filter((s) => !this.isConnected(s.playerId)) : [];
    return { waiting, freeSeats: free.map(({ playerId, name }) => ({ playerId, name })) };
  }
}

function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
}
