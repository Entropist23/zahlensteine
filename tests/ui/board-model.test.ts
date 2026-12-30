import { describe, expect, test } from 'vitest';
import type { PlayerView } from '../../src/net/protocol';
import { moveTile, resetBoard, sortRack, syncBoard, type Board } from '../../src/ui/board-model';
import { J, t } from '../helpers';

const red456 = [t('red', 4), t('red', 5), t('red', 6)];
const r3 = t('red', 3), b1 = t('blue', 1), b9 = t('blue', 9);
const board = (over: Partial<Board> = {}): Board => ({ turn: 4, base: [red456], table: [red456], rack: [b9, r3, b1], own: [r3, b1, b9], ...over });
const view = (over: Partial<PlayerView> = {}): PlayerView => ({
  you: 'a', hostId: 'a', phase: 'playing', players: [], currentId: 'a', turnNumber: 4, table: [red456], draft: null,
  rack: [r3, b1, b9], poolCount: 9, msLeft: null, paused: false, result: null, ...over,
});

describe('Steine bewegen', () => {
  test('neue Kombination und zurück aufs Brett', () => {
    const out = moveTile(board(), b1, { to: 'new-set' });
    expect([out.table, out.rack]).toEqual([[red456, [b1]], [b9, r3]]);
    const back = moveTile(out, b1, { to: 'rack', position: 1 });
    expect([back.table, back.rack]).toEqual([[red456], [b9, b1, r3]]);
  });
  test('an eine Reihe anlegen ordnet sie', () => {
    expect(moveTile(board(), r3, { to: 'set', index: 0, position: 3 }).table).toEqual([[r3, ...red456]]);
  });
  test('Tischstein darf nicht aufs Brett', () => {
    const b = board();
    expect(moveTile(b, t('red', 4), { to: 'rack', position: 0 })).toEqual(b);
  });
  test('leere Kombination verschwindet, das Ziel dahinter stimmt trotzdem', () => {
    const b = board({ table: [[b1], red456], rack: [b9, r3] });
    expect(moveTile(b, b1, { to: 'set', index: 1, position: 3 }).table).toEqual([[...red456, b1]]);
  });
  test('innerhalb derselben Kombination verschieben', () => {
    const b = board({ table: [[b1, b9, r3], red456], rack: [] });
    expect(moveTile(b, b1, { to: 'set', index: 0, position: 3 }).table[0]).toEqual([b9, r3, b1]);
  });
  test('Brett umordnen', () => {
    expect(moveTile(board(), b9, { to: 'rack', position: 3 }).rack).toEqual([r3, b1, b9]);
    expect(moveTile(board(), b1, { to: 'rack', position: 0 }).rack).toEqual([b1, b9, r3]);
  });
  test('Zurücksetzen behält die Brettordnung', () => {
    const b = moveTile(board(), b9, { to: 'new-set' });
    expect(resetBoard(b)).toEqual({ ...board(), rack: [r3, b1, b9] });
  });
});

describe('neuer Stand vom Gastgeber', () => {
  test('erster Stand übernimmt den gesicherten Entwurf', () => {
    const b = syncBoard(null, view({ draft: [red456, [b1]] }));
    expect([b.table, b.rack, b.base]).toEqual([[red456, [b1]], [r3, b9], [red456]]);
  });
  test('im selben Zug bleiben eigener Entwurf und Ordnung', () => {
    const b = moveTile(board(), b1, { to: 'new-set' });
    expect(syncBoard(b, view({ draft: null }))).toEqual(b);
  });
  test('neue Steine kommen hinten an, die Ordnung bleibt', () => {
    const b = syncBoard(board(), view({ turnNumber: 5, currentId: 'b', rack: [r3, b1, b9, J] }));
    expect(b.rack).toEqual([b9, r3, b1, J]);
  });
  test('Entwurf des Mitspielers ist sichtbar und verschwindet mit seinem Zug', () => {
    const draft = [red456, [J]];
    const theirs = syncBoard(board(), view({ turnNumber: 5, currentId: 'b', draft }));
    expect(theirs.table).toEqual(draft);
    expect(syncBoard(theirs, view({ turnNumber: 6 })).table).toEqual([red456]);
  });
});

test('Sortieren', () => {
  const rack = [J, t('red', 2), t('black', 9), t('blue', 2), t('red', 1)];
  expect(sortRack(rack, 'number')).toEqual([t('red', 1), t('blue', 2), t('red', 2), t('black', 9), J]);
  expect(sortRack(rack, 'color')).toEqual([t('black', 9), t('blue', 2), t('red', 1), t('red', 2), J]);
});

test('gemischte Reihe wird beim Anlegen nur mit der Zusatzregel geordnet', () => {
  const b3 = t('blue', 3);
  const start = (mixedRuns: boolean) => syncBoard(null, view({ rack: [b3], mixedRuns }));
  const drop = { to: 'set', index: 0, position: 3 } as const;
  expect(moveTile(start(false), b3, drop).table).toEqual([[...red456, b3]]);
  expect(moveTile(start(true), b3, drop).table).toEqual([[b3, ...red456]]);
});
