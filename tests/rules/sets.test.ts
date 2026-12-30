import { expect, test } from 'vitest';
import { ALL_TILES, colorOf, isJoker, numberOf } from '../../src/rules/tiles';
import { normalizeSet, setValue } from '../../src/rules/sets';
import { J, K, t } from '../helpers';

test('106 verschiedene Steine', () => expect(new Set(ALL_TILES).size).toBe(106));
test('Farbe und Zahl eines Steins', () => {
  expect([colorOf(t('blue', 7, 1)), numberOf(t('blue', 7, 1))]).toEqual(['blue', 7]);
  expect([isJoker(J), colorOf(J), numberOf(K)]).toEqual([true, null, null]);
});
test.each([
  ['Dreiergruppe', [t('black', 8), t('red', 8), t('blue', 8)], 24],
  ['Vierergruppe', [t('black', 1), t('red', 1), t('blue', 1), t('orange', 1)], 4],
  ['Reihe', [t('blue', 9), t('blue', 10), t('blue', 11)], 30],
  ['ganze Farbe', Array.from({ length: 13 }, (_, i) => t('red', i + 1)), 91],
  ['Joker vorn', [J, t('red', 11), t('red', 12)], 33],
  ['Joker mittig', [t('red', 4), J, t('red', 6)], 15],
  ['Joker in Gruppe', [t('red', 10), t('blue', 10), J], 30],
  ['zwei Joker, höhere Deutung', [J, K, t('red', 5)], 15],
])('gültig: %s', (_n, set, value) => expect(setValue(set)).toBe(value));
test.each([
  ['zu kurz', [t('red', 1), t('red', 2)]],
  ['Farbe doppelt', [t('red', 8), t('red', 8, 1), t('blue', 8)]],
  ['fünf Steine in Gruppe', [t('black', 1), t('red', 1), t('blue', 1), t('orange', 1), J]],
  ['13 auf 1', [t('red', 12), t('red', 13), t('red', 1)]],
  ['Joker vor der 1', [J, t('red', 1), t('red', 2)]],
  ['Joker nach der 13', [t('red', 12), t('red', 13), J]],
  ['Farbmix', [t('red', 1), t('blue', 2), t('red', 3)]],
])('ungültig: %s', (_n, set) => expect(setValue(set)).toBeNull());
test('normalizeSet ordnet Reihen, füllt Lücken mit Jokern und lässt Gültiges stehen', () => {
  expect(normalizeSet([t('red', 5), t('red', 4), t('red', 6)])).toEqual([t('red', 4), t('red', 5), t('red', 6)]);
  expect(normalizeSet([t('red', 4), t('red', 6), J])).toEqual([t('red', 4), J, t('red', 6)]);
  expect(normalizeSet([t('red', 12), t('red', 13), J])).toEqual([J, t('red', 12), t('red', 13)]);
  expect(normalizeSet([J, t('red', 4), t('red', 5)])).toEqual([J, t('red', 4), t('red', 5)]);
  expect(normalizeSet([t('red', 4), t('blue', 9)])).toEqual([t('red', 4), t('blue', 9)]);
});

const mixed = [t('red', 6), t('black', 7), t('blue', 8)];
test('gemischte Reihe zählt nur mit der Zusatzregel', () => {
  expect(setValue(mixed)).toBeNull();
  expect(setValue(mixed, true)).toBe(21);
  expect(setValue([t('red', 6), J, t('blue', 8)], true)).toBe(21);
  expect(setValue([t('red', 4), t('red', 5), t('red', 6)], true)).toBe(15);
});
test.each([
  ['Lücke', [t('red', 6), t('black', 7), t('blue', 9)]],
  ['13 auf 1', [t('red', 12), t('blue', 13), t('red', 1)]],
  ['zu kurz', [t('red', 6), t('black', 7)]],
  ['Gruppe mit doppelter Farbe', [t('red', 8), t('red', 8, 1), t('blue', 8)]],
])('auch gemischt ungültig: %s', (_n, set) => expect(setValue(set, true)).toBeNull());
test('normalizeSet ordnet gemischte Reihen nur mit der Zusatzregel', () => {
  const loose = [t('black', 7), t('red', 6), t('blue', 8)];
  expect(normalizeSet(loose)).toEqual(loose);
  expect(normalizeSet(loose, true)).toEqual(mixed);
});
