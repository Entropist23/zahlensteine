import { describe, expect, test } from 'vitest';
import { checkTurn, type TurnError } from '../../src/rules/turn';
import type { Table, TileId } from '../../src/rules/tiles';
import { J, t } from '../helpers';

const red456 = [t('red', 4), t('red', 5), t('red', 6)];
const blue = (...n: number[]) => n.map((x) => t('blue', x));

function check(before: Table, after: Table, rack: TileId[], hasMelded = true) {
  return checkTurn({ before, after, rack, hasMelded });
}
function fails(result: ReturnType<typeof check>, reason: TurnError) {
  expect(result).toEqual({ ok: false, reason });
}

describe('erste Auslage', () => {
  test('genau 30 Punkte reichen', () => {
    expect(check([], [blue(9, 10, 11)], [...blue(9, 10, 11), J], false)).toEqual({ ok: true, played: blue(9, 10, 11) });
  });
  test('27 Punkte reichen nicht', () => fails(check([], [blue(8, 9, 10)], blue(8, 9, 10), false), 'meld-too-low'));
  test('mehrere Kombinationen zählen zusammen', () => {
    const sets = [blue(3, 4, 5), [t('red', 6), t('blue', 6), t('black', 6)]];
    expect(check([], sets, sets.flat(), false).ok).toBe(true);
  });
  test('Anlegen an den Tisch ist noch verboten', () => {
    const own = [...blue(9, 10, 11), t('red', 7)];
    fails(check([red456], [[...red456, t('red', 7)], blue(9, 10, 11)], own, false), 'meld-touched-table');
  });
  test('anders angeordnete Tischkombinationen stören nicht', () => {
    const group = [t('red', 1), t('blue', 1), t('black', 1)];
    const after = [blue(9, 10, 11), [...group].reverse(), red456];
    expect(check([red456, group], after, blue(9, 10, 11), false).ok).toBe(true);
  });
});

describe('spätere Züge', () => {
  test('an eine Reihe anlegen', () => {
    expect(check([red456], [[t('red', 3), ...red456]], [t('red', 3)])).toEqual({ ok: true, played: [t('red', 3)] });
  });
  test('Reihe teilen', () => {
    const run = [4, 5, 6, 7, 8].map((n) => t('red', n));
    const six = t('red', 6, 1);
    expect(check([run], [red456, [six, t('red', 7), t('red', 8)]], [six]).ok).toBe(true);
  });
  test('vierten Stein einer Gruppe übernehmen', () => {
    const three = [t('red', 4), t('black', 4), t('orange', 4)];
    expect(check([[...three, t('blue', 4)]], [three, blue(3, 4, 5)], blue(3, 5)).ok).toBe(true);
  });
  test('nur umbauen reicht nicht', () => {
    const run = [1, 2, 3, 4, 5, 6].map((n) => t('red', n));
    fails(check([run], [run.slice(0, 3), run.slice(3)], [t('blue', 1)]), 'nothing-played');
  });
  test('einzelner Stein bleibt übrig', () => fails(check([red456], [red456, [t('blue', 1)]], [t('blue', 1)]), 'invalid-set'));
  test('fremder Stein', () => fails(check([red456], [[...red456, t('red', 7)]], [t('blue', 1)]), 'foreign-tile'));
  test('doppelter Stein', () => {
    fails(check([red456], [red456, [t('red', 4), t('blue', 4), t('black', 4)]], [t('blue', 4), t('black', 4)]), 'foreign-tile');
  });
});

describe('Joker', () => {
  const group = [t('red', 8), t('blue', 8), J];
  const swapped = [t('red', 8), t('blue', 8), t('black', 8)];
  test('durch eigenen Stein ersetzen und neu auslegen', () => {
    expect(check([group], [swapped, [t('red', 1), t('red', 2), J]], [t('black', 8), t('red', 1), t('red', 2)]).ok).toBe(true);
  });
  test('durch Tischstein ersetzen', () => {
    const four = [t('red', 8, 1), t('blue', 8, 1), t('orange', 8), t('black', 8)];
    expect(check([group, four], [swapped, four.slice(0, 3), [...blue(1, 2), J]], blue(1, 2)).ok).toBe(true);
  });
  test('darf nicht behalten werden', () => fails(check([group], [swapped], [t('black', 8)]), 'table-tile-missing'));
});
