import { colorOf, numberOf, type TileId } from '../rules/tiles';
import { h } from './dom';
import { SYMBOLS, tileLabel } from './tile-style';
import { tileStyle } from './tile-theme';

export function tileView(id: TileId, className = ''): HTMLElement {
  const color = colorOf(id);
  const style = tileStyle();
  const el = h(
    'span', { className: `tile ${color ?? 'joker'} ${className}`.trim(), data: { tile: String(id) } },
    h('b', {}, color ? String(numberOf(id)) : '★'),
    h('i', {}, color ? SYMBOLS[style.symbols[color]].sign : 'Joker'),
  );
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', tileLabel(id, style));
  return el;
}
