import { colorOf, numberOf, type Color, type TileId } from '../rules/tiles';
import { h } from './dom';

const SYMBOLS: Record<Color, string> = { black: '●', orange: '▲', blue: '■', red: '◆' };
const NAMES: Record<Color, string> = { black: 'Schwarz', orange: 'Orange', blue: 'Blau', red: 'Rot' };

export function tileView(id: TileId, className = ''): HTMLElement {
  const color = colorOf(id);
  const el = h(
    'span', { className: `tile ${color ?? 'joker'} ${className}`.trim(), data: { tile: String(id) } },
    h('b', {}, color ? String(numberOf(id)) : '★'),
    h('i', {}, color ? SYMBOLS[color] : 'Joker'),
  );
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', color ? `${NAMES[color]} ${numberOf(id)}` : 'Joker');
  return el;
}
