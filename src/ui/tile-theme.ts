import type { KeyValueStore } from '../host/save';
import { DEFAULT_STYLE, cssVariables, fitText, loadStyle, saveStyle, type TileStyle } from './tile-style';

/** Das geltende Aussehen der Steine. Farben und Größen stehen als CSS-Variablen am Dokument. */
let current: TileStyle = DEFAULT_STYLE;
let store: KeyValueStore | null = null;
let listener: () => void = () => {};

export const tileStyle = () => current;

/** Breite der breitesten Zahl und des Wortes „Joker“ in der Schrift dieses Geräts, je Pixel Schriftgröße. */
function textWidths(): { number: number; joker: number } {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return { number: 0, joker: 0 };
  const family = getComputedStyle(document.documentElement).fontFamily;
  const width = (weight: number, words: string[]) => {
    context.font = `${weight} 100px ${family}`;
    return Math.max(...words.map((word) => context.measureText(word).width)) / 100;
  };
  return { number: width(800, ['10', '11', '12', '13']), joker: width(600, ['Joker']) };
}

function apply(style: TileStyle): void {
  current = style;
  for (const [name, value] of Object.entries({ ...cssVariables(style), ...fitText(style, textWidths()) })) document.documentElement.style.setProperty(name, value);
}

export function initTheme(from: KeyValueStore, onChange: () => void): void {
  store = from;
  listener = onChange;
  apply(loadStyle(from));
}

export function changeTheme(style: TileStyle): void {
  apply(style);
  if (store) saveStyle(store, style);
  listener();
}
