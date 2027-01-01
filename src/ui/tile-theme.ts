import type { KeyValueStore } from '../host/save';
import { DEFAULT_STYLE, cssVariables, loadStyle, saveStyle, type TileStyle } from './tile-style';

/** Das geltende Aussehen der Steine. Farben und Größen stehen als CSS-Variablen am Dokument. */
let current: TileStyle = DEFAULT_STYLE;
let store: KeyValueStore | null = null;
let listener: () => void = () => {};

export const tileStyle = () => current;

function apply(style: TileStyle): void {
  current = style;
  for (const [name, value] of Object.entries(cssVariables(style))) document.documentElement.style.setProperty(name, value);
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
