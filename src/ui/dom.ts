type Child = Node | string | null | false;

/** Baut ein Element. Texte landen immer als Text im Dokument, nie als HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'dataset'>> & { data?: Record<string, string> } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { data, ...rest } = props;
  Object.assign(el, rest);
  Object.assign(el.dataset, data ?? {});
  el.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return el;
}

export function button(label: string, onclick: () => void, className = ''): HTMLButtonElement {
  return h('button', { type: 'button', className, onclick }, label);
}

export function field(label: string, control: HTMLElement): HTMLLabelElement {
  return h('label', { className: 'field' }, h('span', {}, label), control);
}

/** Ein Bildschirm: einmal gebaut, danach nur aktualisiert. */
export interface Screen<T> {
  el: HTMLElement;
  update(state: T): void;
}
