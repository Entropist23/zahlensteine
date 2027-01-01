import { describe, expect, test } from 'vitest';
import {
  DEFAULT_STYLE, STYLE_KEY, SWATCHES, contrast, cssVariables, fitText, inkOn, loadStyle, saveStyle, setSymbol, similar, tileLabel, warnings,
  type TileStyle,
} from '../../src/ui/tile-style';
import { MemoryStore, J, t } from '../helpers';

const style = (over: Partial<TileStyle> = {}): TileStyle => ({ ...DEFAULT_STYLE, ...over });
const colors = (over: Partial<TileStyle['colors']>) => ({ ...DEFAULT_STYLE.colors, ...over });
const stored = (value: unknown) => {
  const store = new MemoryStore();
  store.setItem(STYLE_KEY, typeof value === 'string' ? value : JSON.stringify(value));
  return loadStyle(store);
};

describe('Lesbarkeit', () => {
  test('Kontrast und Schriftfarbe', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(inkOn('#ffe100')).toBe('#000000');
    expect(inkOn('#0a47c4')).toBe('#ffffff');
  });
  test('Voreinstellung: Dreieck grün mit weißem Symbol, ohne Warnung', () => {
    const { orange } = DEFAULT_STYLE.colors;
    expect(tileLabel(t('orange', 8), DEFAULT_STYLE)).toBe('Grün 8, Dreieck');
    expect(inkOn(orange)).toBe('#ffffff');
    expect(contrast(orange, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(warnings(DEFAULT_STYLE)).toEqual([]);
  });
  test('vorgeschlagene Farben sind auf Farbflächen lesbar und unterscheidbar', () => {
    for (const a of SWATCHES) {
      expect(contrast(a.hex, inkOn(a.hex))).toBeGreaterThanOrEqual(4.5);
      for (const b of SWATCHES) expect([a.name, b.name, similar(a.hex, b.hex)]).toEqual([a.name, b.name, a === b]);
    }
  });
  test('warnt bei ähnlichen Farben und schwachem Kontrast', () => {
    expect(warnings(style({ colors: colors({ red: '#0a8a30' }) }))).toEqual(['Dreieck und Raute haben sehr ähnliche Farben.']);
    expect(warnings(style({ layout: 'number' }))).toEqual(['Quadrat hebt sich zu schwach vom Hintergrund ab.']);
    expect(warnings(style({ background: 'black' }))).toEqual(['Kreis hebt sich zu schwach vom Hintergrund ab.']);
    expect(warnings(style({ background: 'black', layout: 'full' }))).toEqual([]);
  });
});

describe('Symbole', () => {
  test('ein vergebenes Symbol wird getauscht statt verdoppelt', () => {
    const next = setSymbol(DEFAULT_STYLE, 'red', 'circle');
    expect([next.symbols.red, next.symbols.black]).toEqual(['circle', 'diamond']);
    expect(new Set(Object.values(next.symbols)).size).toBe(4);
  });
  test('Vorlesetext folgt den Einstellungen', () => {
    const own = style({ colors: colors({ blue: '#123456' }), symbols: { ...DEFAULT_STYLE.symbols, blue: 'heart' } });
    expect(tileLabel(t('blue', 3), own)).toBe('Eigene Farbe 3, Herz');
    expect(tileLabel(J, own)).toBe('Joker');
  });
});

describe('Speichern', () => {
  test('hin und zurück', () => {
    const store = new MemoryStore();
    const own = style({ background: 'cream', layout: 'full', sizes: { tile: 2, number: 1, symbol: 0 } });
    saveStyle(store, own);
    expect(loadStyle(store)).toEqual(own);
  });
  test.each([['nichts', 'null'], ['kaputt', '{'], ['Liste', []], ['leer', {}]])('%s ergibt die Voreinstellung', (_n, raw) =>
    expect(stored(raw)).toEqual(DEFAULT_STYLE));
  test('einzelne ungültige Werte fallen zurück, gültige bleiben', () => {
    const loaded = stored({
      colors: { red: 'url(x)', blue: '#123456' }, symbols: { black: 'heart', red: 'heart' },
      layout: 'quer', background: 'cream', sizes: { tile: 9, number: 1 },
    });
    expect(loaded).toEqual(style({ colors: colors({ blue: '#123456' }), background: 'cream', sizes: { tile: 0, number: 1, symbol: 0 } }));
  });
  test('gesperrter Speicher stört nicht', () => {
    const blocked = { getItem: () => { throw new Error('zu'); }, setItem: () => { throw new Error('zu'); }, removeItem: () => {} };
    expect(loadStyle(blocked)).toEqual(DEFAULT_STYLE);
    expect(() => saveStyle(blocked, DEFAULT_STYLE)).not.toThrow();
  });
});

test('Darstellung: Farben je nach Aufbau', () => {
  expect(cssVariables(DEFAULT_STYLE)).toMatchObject({ '--bg-red': '#ffffff', '--num-red': '#000000', '--bar-red': DEFAULT_STYLE.colors.red, '--sym-red': '#ffffff' });
  expect(cssVariables(style({ layout: 'full' }))).toMatchObject({ '--bg-blue': DEFAULT_STYLE.colors.blue, '--num-blue': '#000000', '--sym-blue': '#000000' });
  expect(cssVariables(style({ layout: 'number', background: 'black' }))).toMatchObject({ '--bg-red': '#000000', '--num-red': DEFAULT_STYLE.colors.red, '--sym-red': DEFAULT_STYLE.colors.red });
});

test('breite Schrift begrenzt Zahl und Joker, schmale nicht', () => {
  const big = style({ sizes: { tile: 0, number: 2, symbol: 2 } });
  expect(fitText(big, { number: 1.1, joker: 2.8 })).toEqual({ '--number-size': '1.22', '--joker-size': '1.12' });
  const wide = fitText(big, { number: 1.4, joker: 3.3 });
  expect(25.6 * 1.4 * Number(wide['--number-size'])).toBeCloseTo(37, 5);
  expect(10.88 * 3.3 * Number(wide['--joker-size'])).toBeCloseTo(37, 5);
});
