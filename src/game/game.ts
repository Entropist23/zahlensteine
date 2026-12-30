import { scoreBlocked, scoreWin } from '../rules/scoring';
import { ALL_TILES, numberOf, type Table, type TileId } from '../rules/tiles';
import { checkTurn, type TurnError } from '../rules/turn';

/** Liefert Zufallszahlen in [0, 1). */
export type Rng = () => number;

export interface PlayerState {
  id: string;
  name: string;
  rack: TileId[];
  hasMelded: boolean;
  active: boolean;
}

export interface GameResult {
  reason: 'rack-empty' | 'blocked' | 'aborted';
  winnerIds: string[];
  points: Record<string, number>;
}

export interface GameState {
  players: PlayerState[];
  currentId: string;
  turnNumber: number;
  table: Table;
  pool: TileId[];
  /** Steine ausgeschiedener Spieler. */
  removed: TileId[];
  passes: number;
  result: GameResult | null;
  /** Reihen dürfen verschiedene Farben enthalten. Fehlt in älteren Spielständen. */
  mixedRuns?: boolean;
}

export type MoveError = TurnError | 'not-your-turn' | 'game-over';
export type Outcome = { ok: true; state: GameState } | { ok: false; reason: MoveError };

export const START_TILES = 14;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
const TIMEOUT_PENALTY = 3;

function shuffle(tiles: readonly TileId[], rng: Rng): TileId[] {
  const deck = [...tiles];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

/** Jeder zieht einen Stein, die höchste Zahl beginnt. Joker zählen nicht. */
export function drawStarter(ids: string[], deck: readonly TileId[]): string {
  const numbers = deck.map(numberOf).filter((n): n is number => n !== null);
  let contenders = ids;
  while (contenders.length > 1 && numbers.length >= contenders.length) {
    const drawn = contenders.map((id) => ({ id, number: numbers.shift()! }));
    const best = Math.max(...drawn.map((d) => d.number));
    contenders = drawn.filter((d) => d.number === best).map((d) => d.id);
  }
  return contenders[0]!;
}

export function createGame(players: { id: string; name: string }[], rng: Rng, mixedRuns = false): GameState {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new Error('2 bis 4 Spieler nötig');
  const currentId = drawStarter(players.map((p) => p.id), shuffle(ALL_TILES, rng));
  const pool = shuffle(ALL_TILES, rng);
  return {
    players: players.map(({ id, name }) => ({ id, name, rack: pool.splice(0, START_TILES), hasMelded: false, active: true })),
    currentId,
    turnNumber: 1,
    table: [],
    pool,
    removed: [],
    passes: 0,
    result: null,
    mixedRuns,
  };
}

const activeRacks = (state: GameState) =>
  Object.fromEntries(state.players.filter((p) => p.active).map((p) => [p.id, p.rack]));

function nextTurn(state: GameState): GameState {
  const n = state.players.length;
  const from = state.players.findIndex((p) => p.id === state.currentId);
  for (let step = 1; step <= n; step++) {
    const candidate = state.players[(from + step) % n]!;
    if (candidate.active) return { ...state, currentId: candidate.id, turnNumber: state.turnNumber + 1 };
  }
  return state;
}

function withPlayer(state: GameState, id: string, change: Partial<PlayerState>): GameState {
  return { ...state, players: state.players.map((p) => (p.id === id ? { ...p, ...change } : p)) };
}

function turnProblem(state: GameState, playerId: string): MoveError | null {
  if (state.result) return 'game-over';
  return state.currentId === playerId ? null : 'not-your-turn';
}

const current = (state: GameState) => state.players.find((p) => p.id === state.currentId)!;

export function playTurn(state: GameState, playerId: string, after: Table): Outcome {
  const problem = turnProblem(state, playerId);
  if (problem) return { ok: false, reason: problem };
  const me = current(state);
  const check = checkTurn({ before: state.table, after, rack: me.rack, hasMelded: me.hasMelded, mixedRuns: state.mixedRuns });
  if (!check.ok) return check;

  const rack = me.rack.filter((id) => !check.played.includes(id));
  const next: GameState = {
    ...withPlayer(state, playerId, { rack, hasMelded: true }),
    table: after.map((set) => [...set]),
    passes: 0,
  };
  if (rack.length) return { ok: true, state: nextTurn(next) };
  const points = scoreWin(activeRacks(next), playerId);
  return { ok: true, state: { ...next, result: { reason: 'rack-empty', winnerIds: [playerId], points } } };
}

function drawAndPass(state: GameState, count: number): GameState {
  const me = current(state);
  if (state.pool.length) {
    const drawn = state.pool.slice(0, count);
    const next = withPlayer(state, me.id, { rack: [...me.rack, ...drawn] });
    return nextTurn({ ...next, pool: state.pool.slice(count), passes: 0 });
  }
  const passes = state.passes + 1;
  if (passes < state.players.filter((p) => p.active).length) return nextTurn({ ...state, passes });
  return { ...state, passes, result: { reason: 'blocked', ...scoreBlocked(activeRacks(state)) } };
}

/** Zieht einen Stein. Bei leerem Vorrat heißt das: passen. */
export function drawTile(state: GameState, playerId: string): Outcome {
  const problem = turnProblem(state, playerId);
  return problem ? { ok: false, reason: problem } : { ok: true, state: drawAndPass(state, 1) };
}

export function timeOut(state: GameState, playerId: string, draft: Table | null): Outcome {
  const problem = turnProblem(state, playerId);
  if (problem) return { ok: false, reason: problem };
  if (draft) {
    const played = playTurn(state, playerId, draft);
    if (played.ok) return played;
  }
  const touched = draft !== null && JSON.stringify(draft) !== JSON.stringify(state.table);
  return { ok: true, state: drawAndPass(state, touched ? TIMEOUT_PENALTY : 1) };
}

export function removePlayer(state: GameState, playerId: string): GameState {
  const leaving = state.players.find((p) => p.id === playerId);
  if (!leaving?.active || state.result) return state;
  const next: GameState = {
    ...withPlayer(state, playerId, { active: false, rack: [] }),
    removed: [...state.removed, ...leaving.rack],
    passes: 0,
  };
  const left = next.players.filter((p) => p.active);
  if (left.length < MIN_PLAYERS) {
    const points = Object.fromEntries(left.map((p) => [p.id, 0]));
    return { ...next, result: { reason: 'aborted', winnerIds: [], points } };
  }
  return state.currentId === playerId ? nextTurn(next) : next;
}
