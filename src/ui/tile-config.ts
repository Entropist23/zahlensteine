import { tileId, type TileId } from '../rules/tiles';
import { button, field, h } from './dom';
import { texts } from './texts';
import {
  DEFAULT_STYLE, KINDS, SWATCHES, SYMBOLS, setSymbol, warnings,
  type Background, type Kind, type Layout, type Size, type SizeName, type SymbolName, type TileStyle,
} from './tile-style';
import { changeTheme, tileStyle } from './tile-theme';
import { tileView } from './tile-view';

const JOKER = 104;
const SAMPLES: Record<Kind, TileId> = {
  black: tileId('black', 8, 0), orange: tileId('orange', 10, 0), blue: tileId('blue', 11, 0), red: tileId('red', 13, 0), joker: JOKER,
};
const t = texts.tileConfig;

/** Eine Reihe von Knöpfen, von denen genau einer gewählt ist. */
function choice<T>(label: string, options: { value: T; label: string }[], current: () => T, pick: (value: T) => void) {
  const buttons = options.map((o) => ({ value: o.value, el: button(o.label, () => pick(o.value), 'option') }));
  const el = h('div', { className: 'choice', role: 'group', ariaLabel: label }, h('span', {}, label), h('div', { className: 'row' }, ...buttons.map((b) => b.el)));
  return { el, update: () => buttons.forEach((b) => (b.el.ariaPressed = String(b.value === current()))) };
}

const options = <T extends string>(names: Record<T, string>) => (Object.keys(names) as T[]).map((value) => ({ value, label: names[value] }));

/** Dialog „Steine gestalten“. Jede Änderung gilt sofort und nur auf diesem Gerät. */
export function openTileConfig(): void {
  let selected: Kind = 'orange';
  const set = (change: Partial<TileStyle>) => {
    changeTheme({ ...tileStyle(), ...change });
    render();
  };
  const setColor = (hex: string) => set({ colors: { ...tileStyle().colors, [selected]: hex } });

  const preview = h('div', { className: 'preview' });
  const notes = h('div', { className: 'notes', role: 'status' });

  const swatches = SWATCHES.map((s) => {
    const el = button('', () => setColor(s.hex), 'swatch');
    el.ariaLabel = s.name;
    el.title = s.name;
    el.style.background = s.hex;
    return { ...s, el };
  });
  const custom = h('input', { type: 'color', oninput: () => setColor(custom.value) });

  const symbols = (Object.keys(SYMBOLS) as SymbolName[]).map((name) => {
    const el = button(SYMBOLS[name].sign, () => selected !== 'joker' && set(setSymbol(tileStyle(), selected, name)), 'option symbol');
    el.ariaLabel = SYMBOLS[name].name;
    return { name, el };
  });
  const symbolRow = h('div', { className: 'choice', role: 'group', ariaLabel: t.symbol }, h('span', {}, t.symbol), h('div', { className: 'row' }, ...symbols.map((s) => s.el)));

  const layout = choice<Layout>(t.layout, options(t.layouts), () => tileStyle().layout, (value) => set({ layout: value }));
  const background = choice<Background>(t.background, options(t.backgrounds), () => tileStyle().background, (value) => set({ background: value }));
  const sizes = (['tile', 'number', 'symbol'] as SizeName[]).map((name) =>
    choice<Size>(
      t.sizes[name], t.steps.map((label, i) => ({ value: i as Size, label })),
      () => tileStyle().sizes[name], (value) => set({ sizes: { ...tileStyle().sizes, [name]: value } }),
    ),
  );

  function render(): void {
    const style = tileStyle();
    const focused = preview.contains(document.activeElement);
    preview.replaceChildren(
      ...KINDS.map((kind) => {
        const el = button('', () => {
          selected = kind;
          render();
        }, 'sample');
        el.append(tileView(SAMPLES[kind]));
        el.ariaLabel = t.edit(kind === 'joker' ? 'Joker' : SYMBOLS[style.symbols[kind]].name);
        el.ariaPressed = String(kind === selected);
        return el;
      }),
    );
    if (focused) preview.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    notes.replaceChildren(...warnings(style).map((text) => h('p', { className: 'error' }, text)));
    const color = style.colors[selected];
    for (const s of swatches) s.el.ariaPressed = String(s.hex === color);
    custom.value = color;
    symbolRow.hidden = selected === 'joker';
    if (selected !== 'joker') for (const s of symbols) s.el.ariaPressed = String(s.name === style.symbols[selected]);
    for (const part of [layout, background, ...sizes]) part.update();
    // Bei ganz farbigen Steinen gibt es keinen Hintergrund.
    background.el.hidden = style.layout === 'full';
  }

  const reset = button(t.reset, () => {
    if (confirm(t.resetQuestion)) set(DEFAULT_STYLE);
  });
  const dialog = h(
    'dialog', { className: 'tile-config', onclose: () => dialog.remove() },
    h('header', {}, h('h2', {}, t.title), button(t.done, () => dialog.close(), 'primary')),
    h('div', { className: 'stage' }, preview, h('p', { className: 'hint' }, t.hint), notes),
    h(
      'div', { className: 'controls' },
      h('div', { className: 'choice', role: 'group', ariaLabel: t.color }, h('span', {}, t.color), h('div', { className: 'row' }, ...swatches.map((s) => s.el)), field(t.custom, custom)),
      symbolRow, layout.el, background.el, ...sizes.map((s) => s.el),
      h('div', { className: 'row' }, reset),
    ),
  );
  dialog.setAttribute('aria-label', t.title);
  document.body.append(dialog);
  render();
  dialog.showModal();
}

export const tileConfigButton = (label: string = t.title, className = '') => button(label, openTileConfig, className);
