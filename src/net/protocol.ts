import type { GameResult, MoveError } from '../game/game';
import { TILE_COUNT, type Table, type TileId } from '../rules/tiles';

export const PROTOCOL_VERSION = 1;
const MAX_NAME_INPUT = 200;

export type ClientMessage =
  | { type: 'hello'; v: number; name: string; seat: string | null; /** Kennt gemischte Reihen. */ mixed?: boolean }
  | { type: 'draft'; turn: number; table: Table }
  | { type: 'play'; turn: number; table: Table }
  | { type: 'draw'; turn: number }
  | { type: 'ping' };

const CLOSE_REASONS = ['version', 'full', 'removed', 'ended', 'replaced'] as const;
export type CloseReason = (typeof CLOSE_REASONS)[number];

export interface PlayerInfo {
  id: string;
  name: string;
  tileCount: number;
  hasMelded: boolean;
  connected: boolean;
  active: boolean;
  total: number;
}

export interface PlayerView {
  you: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'finished';
  players: PlayerInfo[];
  currentId: string | null;
  turnNumber: number;
  table: Table;
  draft: Table | null;
  rack: TileId[];
  poolCount: number;
  msLeft: number | null;
  paused: boolean;
  result: GameResult | null;
  /** Fehlt bei älteren Gastgebern. */
  mixedRuns?: boolean;
}

export type HostMessage =
  | { type: 'welcome'; seat: string }
  | { type: 'need-name' }
  | { type: 'wait-seat' }
  | { type: 'view'; view: PlayerView }
  | { type: 'reject'; reason: MoveError }
  | { type: 'closed'; reason: CloseReason }
  | { type: 'pong' };

type Fields = Record<string, unknown>;

const isObject = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x);
const isString = (x: unknown): x is string => typeof x === 'string';
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isTiles = (x: unknown): x is TileId[] =>
  Array.isArray(x) && x.length <= TILE_COUNT && x.every((id) => Number.isInteger(id) && id >= 0 && id < TILE_COUNT);
const isTable = (x: unknown): x is Table =>
  Array.isArray(x) &&
  x.length <= TILE_COUNT &&
  x.every((set) => isTiles(set) && set.length > 0) &&
  x.reduce((sum: number, set: TileId[]) => sum + set.length, 0) <= TILE_COUNT;

export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (!isObject(raw)) return null;
  const { type, turn, table } = raw;
  switch (type) {
    case 'ping':
      return { type };
    case 'draw':
      return isNumber(turn) ? { type, turn } : null;
    case 'play':
    case 'draft':
      return isNumber(turn) && isTable(table) ? { type, turn, table } : null;
    case 'hello': {
      const { v, name, seat } = raw;
      if (!isNumber(v)) return null;
      // Der Gastgeber soll einer fremden Version noch antworten können.
      if (v !== PROTOCOL_VERSION) return { type, v, name: '', seat: null };
      if (!isString(name) || name.length > MAX_NAME_INPUT) return null;
      return seat === null || isString(seat) ? { type, v, name, seat, mixed: raw.mixed === true } : null;
    }
    default:
      return null;
  }
}

function isPlayerInfo(x: unknown): x is PlayerInfo {
  return (
    isObject(x) && isString(x.id) && isString(x.name) && isNumber(x.tileCount) && isNumber(x.total) &&
    typeof x.connected === 'boolean' && typeof x.active === 'boolean' && typeof x.hasMelded === 'boolean'
  );
}

function isResult(x: unknown): x is GameResult {
  return (
    isObject(x) && isString(x.reason) && Array.isArray(x.winnerIds) && x.winnerIds.every(isString) &&
    isObject(x.points) && Object.values(x.points).every(isNumber)
  );
}

function isView(x: unknown): x is PlayerView {
  return (
    isObject(x) && isString(x.you) && isString(x.hostId) &&
    (x.phase === 'lobby' || x.phase === 'playing' || x.phase === 'finished') &&
    Array.isArray(x.players) && x.players.every(isPlayerInfo) &&
    (x.currentId === null || isString(x.currentId)) && isNumber(x.turnNumber) &&
    isTable(x.table) && (x.draft === null || isTable(x.draft)) && isTiles(x.rack) && isNumber(x.poolCount) &&
    (x.msLeft === null || isNumber(x.msLeft)) && typeof x.paused === 'boolean' &&
    (x.result === null || isResult(x.result)) &&
    (x.mixedRuns === undefined || typeof x.mixedRuns === 'boolean')
  );
}

export function parseHostMessage(raw: unknown): HostMessage | null {
  if (!isObject(raw)) return null;
  switch (raw.type) {
    case 'pong':
    case 'need-name':
    case 'wait-seat':
      return { type: raw.type };
    case 'welcome':
      return isString(raw.seat) ? { type: 'welcome', seat: raw.seat } : null;
    case 'reject':
      return isString(raw.reason) ? { type: 'reject', reason: raw.reason as MoveError } : null;
    case 'closed': {
      const reason = CLOSE_REASONS.find((r) => r === raw.reason);
      return reason ? { type: 'closed', reason } : null;
    }
    case 'view':
      return isView(raw.view) ? { type: 'view', view: raw.view } : null;
    default:
      return null;
  }
}
