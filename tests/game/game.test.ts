import { describe, expect, test } from 'vitest';
import {
  createGame, drawStarter, drawTile, playTurn, removePlayer, timeOut,
  type GameState, type Outcome,
} from '../../src/game/game';
import { setValue } from '../../src/rules/sets';
import { COLORS, tileId, type TileId } from '../../src/rules/tiles';
import { J, K, seeded, t } from '../helpers';

const people = (n: number) => ['a', 'b', 'c', 'd', 'e'].slice(0, n).map((id) => ({ id, name: id.toUpperCase() }));
const ok = (o: Outcome): GameState => {
  if (!o.ok) throw new Error(o.reason);
  return o.state;
};
const red456 = [t('red', 4), t('red', 5), t('red', 6)];

function state(over: Partial<GameState> & { racks?: Record<string, TileId[]>; melded?: boolean } = {}): GameState {
  const { racks = { a: [t('red', 3), t('blue', 1)], b: [t('blue', 9)], c: [t('blue', 10)] }, melded = true, ...rest } = over;
  return {
    players: Object.entries(racks).map(([id, rack]) => ({ id, name: id, rack, hasMelded: melded, active: true })),
    currentId: 'a', turnNumber: 1, table: [red456], pool: [t('black', 1), t('black', 2), t('black', 3), t('black', 4)],
    removed: [], passes: 0, result: null, ...rest,
  };
}
const rackOf = (s: GameState, id: string) => s.players.find((p) => p.id === id)!.rack;

describe('Beginn', () => {
  test.each([2, 3, 4])('%i Spieler', (n) => {
    const g = createGame(people(n), seeded(n));
    expect(g.players.every((p) => p.rack.length === 14 && p.active && !p.hasMelded)).toBe(true);
    expect(g.pool.length).toBe(106 - 14 * n);
    expect(g.turnNumber).toBe(1);
  });
  test.each([1, 5])('%i Spieler geht nicht', (n) => expect(() => createGame(people(n), seeded(1))).toThrow());
  test('höchste Zahl beginnt', () => expect(drawStarter(['a', 'b', 'c'], [t('red', 3), t('red', 12), t('blue', 7)])).toBe('b'));
  test('Joker wird ersetzt', () => expect(drawStarter(['a', 'b'], [J, t('red', 13), t('red', 2)])).toBe('a'));
  test('bei Gleichstand ziehen nur die Betroffenen neu', () => {
    const deck = [t('red', 9), t('red', 2), t('blue', 9), t('red', 1), t('blue', 5)];
    expect(drawStarter(['a', 'b', 'c'], deck)).toBe('c');
  });
});

describe('Auslegen', () => {
  test('gibt den Zug weiter', () => {
    const before = state({ passes: 1, melded: false, table: [], racks: { a: [t('blue', 9), t('blue', 10), t('blue', 11), J], b: [K] } });
    const copy = structuredClone(before);
    const s = ok(playTurn(before, 'a', [[t('blue', 9), t('blue', 10), t('blue', 11)]]));
    expect(s).toMatchObject({ currentId: 'b', turnNumber: 2, passes: 0, result: null });
    expect(s.players[0]).toMatchObject({ hasMelded: true, rack: [J] });
    expect(before).toEqual(copy);
  });
  test('ausgeschiedene Spieler werden übersprungen', () => {
    const s = state();
    s.players[1]!.active = false;
    expect(ok(drawTile(s, 'a')).currentId).toBe('c');
  });
  test('letzter Stein gewinnt', () => {
    const s = ok(playTurn(state({ racks: { a: [t('red', 3)], b: [t('blue', 9)], c: [J] } }), 'a', [[t('red', 3), ...red456]]));
    expect(s.result).toEqual({ reason: 'rack-empty', winnerIds: ['a'], points: { a: 39, b: -9, c: -30 } });
    expect(drawTile(s, s.currentId)).toEqual({ ok: false, reason: 'game-over' });
  });
  test('falscher Spieler und ungültiger Zug', () => {
    expect(playTurn(state(), 'b', [red456])).toEqual({ ok: false, reason: 'not-your-turn' });
    expect(playTurn(state(), 'a', [red456])).toEqual({ ok: false, reason: 'nothing-played' });
  });
});

describe('Ziehen und Passen', () => {
  test('zieht einen Stein', () => {
    const s = ok(drawTile(state({ passes: 1 }), 'a'));
    expect([s.pool.length, rackOf(s, 'a').length, s.currentId, s.passes]).toEqual([3, 3, 'b', 0]);
  });
  test('passen alle, endet die Partie', () => {
    let s = state({ pool: [] });
    s = ok(drawTile(s, 'a'));
    s = ok(drawTile(s, 'b'));
    expect(s.result).toBeNull();
    s = ok(drawTile(s, 'c'));
    expect(s.result).toEqual({ reason: 'blocked', winnerIds: ['a'], points: { a: 11, b: -5, c: -6 } });
  });
});

describe('Zeit abgelaufen', () => {
  const count = (o: Outcome) => rackOf(ok(o), 'a').length;
  test('gültiger Entwurf zählt', () => {
    const s = ok(timeOut(state(), 'a', [[t('red', 3), ...red456]]));
    expect(rackOf(s, 'a')).toEqual([t('blue', 1)]);
  });
  test('angefangener Umbau kostet drei Steine', () => {
    const s = ok(timeOut(state(), 'a', [red456, [t('blue', 1)]]));
    expect([s.table, rackOf(s, 'a').length, s.pool.length, s.currentId]).toEqual([[red456], 5, 1, 'b']);
  });
  test('nichts bewegt kostet einen Stein', () => {
    expect(count(timeOut(state(), 'a', null))).toBe(3);
    expect(count(timeOut(state(), 'a', [red456]))).toBe(3);
  });
  test('fast leerer Vorrat', () => expect(count(timeOut(state({ pool: [J, K] }), 'a', [[t('blue', 1)], red456]))).toBe(4));
  test('leerer Vorrat zählt als Passen', () => expect(ok(timeOut(state({ pool: [] }), 'a', null)).passes).toBe(1));
});

describe('Ausscheiden', () => {
  test('Steine sind aus dem Spiel, der nächste ist dran', () => {
    const s = removePlayer(state({ passes: 1 }), 'a');
    expect(s).toMatchObject({ currentId: 'b', removed: [t('red', 3), t('blue', 1)], passes: 0, result: null, turnNumber: 2 });
    expect(s.players[0]).toMatchObject({ active: false, rack: [] });
  });
  test('wer nicht dran war, ändert die Reihenfolge nicht', () => {
    expect(removePlayer(state(), 'b')).toMatchObject({ currentId: 'a', turnNumber: 1 });
  });
  test('erscheint nicht in der Wertung', () => {
    let s = removePlayer(state({ pool: [] }), 'a');
    s = ok(drawTile(ok(drawTile(s, 'b')), 'c'));
    expect(s.result!.points).toEqual({ b: 1, c: -1 });
  });
  test('einer bleibt übrig', () => {
    const s = removePlayer(removePlayer(state(), 'a'), 'b');
    expect(s.result).toEqual({ reason: 'aborted', winnerIds: [], points: { c: 0 } });
  });
});

/** Sucht einfache Kombinationen ohne Joker auf dem Brett. */
function setsFrom(rack: TileId[]): TileId[][] {
  const left = new Set(rack);
  const has = (c: (typeof COLORS)[number], n: number) =>
    n > 13 ? undefined : ([0, 1] as const).map((x) => tileId(c, n, x)).find((id) => left.has(id));
  const found: TileId[][] = [];
  const take = (set: TileId[]) => {
    if (setValue(set) === null) return;
    set.forEach((id) => left.delete(id));
    found.push(set);
  };
  for (let n = 13; n >= 1; n--) take(COLORS.map((c) => has(c, n)).filter((x): x is number => x !== undefined));
  for (const c of COLORS) for (let n = 1; n <= 11; n++) take([has(c, n), has(c, n + 1), has(c, n + 2)].filter((x): x is number => x !== undefined));
  return found;
}

test.each([2, 3, 4])('je 50 ganze Partien mit %i Spielern bleiben vollständig', (n) => {
  const reasons = new Set<string>();
  for (let seed = 0; seed < 50; seed++) {
    let s = createGame(people(n), seeded(seed * 10 + n));
    let turns = 0;
    while (!s.result) {
      const me = s.players.find((p) => p.id === s.currentId)!;
      const sets = setsFrom(me.rack);
      const play = sets.length ? playTurn(s, me.id, [...s.table, ...sets]) : null;
      s = play?.ok ? play.state : ok(drawTile(s, me.id));
      const all = [...s.players.flatMap((p) => p.rack), ...s.table.flat(), ...s.pool, ...s.removed];
      if (all.length !== 106 || new Set(all).size !== 106) throw new Error(`Steine fehlen, Startwert ${seed}`);
      if (++turns > 500) throw new Error(`endet nicht, Startwert ${seed}`);
    }
    reasons.add(s.result.reason);
    expect(Object.keys(s.result.points).length).toBe(n);
  }
  expect(reasons.size).toBeGreaterThan(0);
});

test('gemischte Reihen gelten nur, wenn die Partie sie erlaubt', () => {
  const run = [t('red', 9), t('black', 10), t('blue', 11)];
  const racks = { a: [...run, t('red', 1)], b: [t('blue', 9)] };
  const after = [red456, run];
  expect(playTurn(state({ racks, melded: false }), 'a', after)).toEqual({ ok: false, reason: 'invalid-set' });
  expect(ok(playTurn(state({ racks, melded: false, mixedRuns: true }), 'a', after)).table).toEqual(after);
  expect(createGame(people(2), seeded(1), true).mixedRuns).toBe(true);
});
