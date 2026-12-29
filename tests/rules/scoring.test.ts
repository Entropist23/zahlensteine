import { expect, test } from 'vitest';
import { rackValue, scoreBlocked, scoreWin } from '../../src/rules/scoring';
import { J, t } from '../helpers';

test('Joker auf dem Brett zählt 30', () => expect(rackValue([t('red', 5), J])).toBe(35));
test('Gewinner erhält die Summe der anderen', () => {
  expect(scoreWin({ a: [], b: [t('red', 5)], c: [J] }, 'a')).toEqual({ a: 35, b: -5, c: -30 });
});
test('blockierte Partie zählt Differenzen', () => {
  expect(scoreBlocked({ a: [t('red', 5)], b: [t('red', 12)], c: [t('blue', 10)] })).toEqual({
    winnerIds: ['a'],
    points: { a: 12, b: -7, c: -5 },
  });
});
test('Gleichstand teilt und rundet ab', () => {
  expect(scoreBlocked({ a: [t('red', 5)], b: [t('blue', 5)], c: [t('blue', 10)] })).toEqual({
    winnerIds: ['a', 'b'],
    points: { a: 2, b: 2, c: -5 },
  });
});
