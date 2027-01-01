import type { KeyValueStore } from '../host/save';
import { COLORS, colorOf, numberOf, type Color, type TileId } from '../rules/tiles';

/** Aussehen der Steine auf diesem Gerät. `Color` benennt nur die vier Sorten, die sichtbare Farbe steht hier. */
export type Kind = Color | 'joker';
export type SymbolName = 'circle' | 'triangle' | 'square' | 'diamond' | 'star' | 'heart' | 'cross';
export type Layout = 'bar' | 'full' | 'number';
export type Background = 'white' | 'cream' | 'black';
export type SizeName = 'tile' | 'number' | 'symbol';
export type Size = 0 | 1 | 2;

export interface TileStyle {
  colors: Record<Kind, string>;
  symbols: Record<Color, SymbolName>;
  layout: Layout;
  background: Background;
  sizes: Record<SizeName, Size>;
}

export const KINDS: readonly Kind[] = [...COLORS, 'joker'];

// Das Zeichen \uFE0E verhindert, dass Android daraus bunte Emojis macht.
export const SYMBOLS: Record<SymbolName, { sign: string; name: string }> = {
  circle: { sign: '●', name: 'Kreis' },
  triangle: { sign: '▲', name: 'Dreieck' },
  square: { sign: '■', name: 'Quadrat' },
  diamond: { sign: '◆', name: 'Raute' },
  star: { sign: '★', name: 'Stern' },
  heart: { sign: '♥\uFE0E', name: 'Herz' },
  cross: { sign: '✚\uFE0E', name: 'Kreuz' },
};
export const BACKGROUNDS: Record<Background, string> = { white: '#ffffff', cream: '#fbf3e0', black: '#000000' };

export const SWATCHES: readonly { name: string; hex: string }[] = [
  { name: 'Schwarz', hex: '#000000' },
  { name: 'Grün', hex: '#08802b' },
  { name: 'Hellblau', hex: '#6fc3ff' },
  { name: 'Rot', hex: '#c4001a' },
  { name: 'Violett', hex: '#6a1b9a' },
  { name: 'Blau', hex: '#0a47c4' },
  { name: 'Orange', hex: '#ffa114' },
  { name: 'Gelb', hex: '#ffee33' },
  { name: 'Pink', hex: '#ff6fb5' },
  { name: 'Braun', hex: '#7a4310' },
];

export const DEFAULT_STYLE: TileStyle = {
  colors: { black: '#000000', orange: '#08802b', blue: '#6fc3ff', red: '#c4001a', joker: '#6a1b9a' },
  symbols: { black: 'circle', orange: 'triangle', blue: 'square', red: 'diamond' },
  layout: 'bar',
  background: 'white',
  sizes: { tile: 0, number: 0, symbol: 0 },
};

/** Vergrößerung je Stufe: normal, groß, sehr groß. Zahl und Symbol passen in jeder Mischung in den Stein. */
const FACTORS: Record<SizeName, readonly [number, number, number]> = {
  tile: [1, 1.2, 1.4],
  number: [1, 1.12, 1.22],
  symbol: [1, 1.2, 1.4],
};
export const tileFactor = (style: TileStyle) => FACTORS.tile[style.sizes.tile];

// --- Lesbarkeit ---

const channels = (hex: string) =>
  [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];

function luminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Kontrast nach WCAG, von 1 (gleich) bis 21 (Schwarz auf Weiß). */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function inkOn(hex: string): string {
  return contrast(hex, '#000000') >= contrast(hex, '#ffffff') ? '#000000' : '#ffffff';
}

/** Farbort in OKLab: Gleiche Abstände wirken fürs Auge etwa gleich groß. */
function oklab(hex: string): [number, number, number] {
  const [r, g, b] = channels(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const SIMILAR = 0.13;
export function similar(a: string, b: string): boolean {
  const [x, y] = [oklab(a), oklab(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < SIMILAR;
}

const kindName = (style: TileStyle, kind: Kind) => (kind === 'joker' ? 'Joker' : SYMBOLS[style.symbols[kind]].name);

export function warnings(style: TileStyle): string[] {
  const list: string[] = [];
  KINDS.forEach((a, i) => {
    for (const b of KINDS.slice(i + 1)) {
      if (similar(style.colors[a], style.colors[b])) list.push(`${kindName(style, a)} und ${kindName(style, b)} haben sehr ähnliche Farben.`);
    }
  });
  // Auf Farbflächen wählt die App die Schrift selbst. Nur Farbe auf Hintergrund kann zu schwach sein.
  const needed = { bar: 1.5, full: 0, number: 4.5 }[style.layout];
  for (const kind of KINDS) {
    if (contrast(style.colors[kind], BACKGROUNDS[style.background]) < needed) {
      list.push(`${kindName(style, kind)} hebt sich zu schwach vom Hintergrund ab.`);
    }
  }
  return list;
}

// --- Ändern und darstellen ---

/** Ist das Symbol schon vergeben, tauschen die beiden Sorten. */
export function setSymbol(style: TileStyle, color: Color, symbol: SymbolName): TileStyle {
  const other = COLORS.find((c) => c !== color && style.symbols[c] === symbol);
  return { ...style, symbols: { ...style.symbols, ...(other && { [other]: style.symbols[color] }), [color]: symbol } };
}

export function tileLabel(id: TileId, style: TileStyle): string {
  const color = colorOf(id);
  if (!color) return 'Joker';
  const name = SWATCHES.find((s) => s.hex === style.colors[color])?.name ?? 'Eigene Farbe';
  return `${name} ${numberOf(id)}, ${SYMBOLS[style.symbols[color]].name}`;
}

export function cssVariables(style: TileStyle): Record<string, string> {
  const { layout, sizes } = style;
  const vars: Record<string, string> = {};
  for (const kind of KINDS) {
    const color = style.colors[kind];
    const background = layout === 'full' ? color : BACKGROUNDS[style.background];
    vars[`--bg-${kind}`] = background;
    vars[`--num-${kind}`] = layout === 'number' ? color : inkOn(background);
    vars[`--bar-${kind}`] = layout === 'bar' ? color : 'transparent';
    vars[`--sym-${kind}`] = layout === 'number' ? color : inkOn(color);
  }
  // Dunkle und farbige Steine brauchen einen hellen Rand, um sich vom Tisch abzuheben.
  vars['--tile-edge'] = layout === 'full' || style.background === 'black' ? '#ffffff' : '#000000';
  for (const name of ['tile', 'number', 'symbol'] as const) vars[`--${name}-size`] = String(FACTORS[name][sizes[name]]);
  return vars;
}

/** Nutzbare Breite im Stein und Schriftgrößen bei Stufe 1, in Pixeln, passend zu style.css. */
const INNER_PX = 37;
const NUMBER_PX = 25.6;
const JOKER_PX = 10.88;

/**
 * Begrenzt Zahl und „Joker“, damit sie auch mit breiter Schrift in den Stein passen.
 * Die Breiten gelten für 1 px Schriftgröße.
 */
export function fitText(style: TileStyle, width: { number: number; joker: number }): Record<string, string> {
  const fit = (wanted: number, px: number, w: number) => String(w > 0 ? Math.min(wanted, INNER_PX / (px * w)) : wanted);
  return {
    '--number-size': fit(FACTORS.number[style.sizes.number], NUMBER_PX, width.number),
    '--joker-size': fit(Math.min(FACTORS.symbol[style.sizes.symbol], 1.12), JOKER_PX, width.joker),
  };
}

// --- Speichern ---

export const STYLE_KEY = 'zahlensteine.steine';

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isOneOf = <T>(x: unknown, list: readonly T[]): x is T => list.includes(x as T);

/** Übernimmt nur gültige Werte, alles andere bleibt bei der Voreinstellung. */
export function loadStyle(store: KeyValueStore): TileStyle {
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(STYLE_KEY) ?? 'null');
  } catch {
    return DEFAULT_STYLE;
  }
  if (!isObject(raw)) return DEFAULT_STYLE;
  const part = (name: string) => (isObject(raw[name]) ? raw[name] : {});
  const [colors, symbols, sizes] = [part('colors'), part('symbols'), part('sizes')];
  const pick = <T>(x: unknown, list: readonly T[], fallback: T) => (isOneOf(x, list) ? x : fallback);

  const style: TileStyle = {
    colors: { ...DEFAULT_STYLE.colors },
    symbols: { ...DEFAULT_STYLE.symbols },
    layout: pick(raw.layout, ['bar', 'full', 'number'], DEFAULT_STYLE.layout),
    background: pick(raw.background, ['white', 'cream', 'black'], DEFAULT_STYLE.background),
    sizes: { tile: pick(sizes.tile, [0, 1, 2], 0), number: pick(sizes.number, [0, 1, 2], 0), symbol: pick(sizes.symbol, [0, 1, 2], 0) },
  };
  for (const kind of KINDS) {
    const color = colors[kind];
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/.test(color)) style.colors[kind] = color;
  }
  const names = COLORS.map((c) => pick(symbols[c], Object.keys(SYMBOLS) as SymbolName[], DEFAULT_STYLE.symbols[c]));
  if (new Set(names).size === names.length) COLORS.forEach((c, i) => (style.symbols[c] = names[i]!));
  return style;
}

export function saveStyle(store: KeyValueStore, style: TileStyle): void {
  try {
    store.setItem(STYLE_KEY, JSON.stringify(style));
  } catch {
    // Ohne Speicher gilt die Einstellung bis zum Schließen der App.
  }
}
