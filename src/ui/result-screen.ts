import type { PlayerView } from '../net/protocol';
import { button, h, type Screen } from './dom';
import type { HostTools } from './lobby-screen';
import { texts } from './texts';

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export function resultScreen(host: HostTools | null): Screen<PlayerView> {
  const title = h('h1');
  const reason = h('p');
  const rows = h('tbody');
  const { columns } = texts;
  const next = button(texts.nextGame, () => host?.start(), 'primary');
  const el = h(
    'main', { className: 'page' },
    h('header', {}, title, reason),
    h(
      'section', { className: 'card' },
      h(
        'table', {},
        h('thead', {}, h('tr', {}, h('th', {}, columns.player), h('th', {}, columns.points), h('th', {}, columns.total))),
        rows,
      ),
      host ? h('div', { className: 'row' }, next, button(texts.endEvening, host.end)) : h('p', { className: 'hint' }, texts.waitForNext),
    ),
  );

  return {
    el,
    update(view) {
      const { result, players } = view;
      if (!result) return;
      const winners = players.filter((p) => result.winnerIds.includes(p.id)).map((p) => p.name);
      title.textContent = winners.length ? texts.wins(winners) : texts.aborted;
      reason.textContent = texts.resultReasons[result.reason];
      next.disabled = players.filter((p) => p.active).length < 2;
      const order = [...players].sort((a, b) => (result.points[b.id] ?? -1e6) - (result.points[a.id] ?? -1e6));
      rows.replaceChildren(
        ...order.map((p) => {
          const points = result.points[p.id];
          const late = p.active && points === undefined;
          return h(
            'tr', {},
            h('td', {}, p.name, late && h('span', { className: 'tag' }, ` ${texts.joinsNext}`), !p.connected && h('span', { className: 'tag warn' }, ` ${texts.away}`)),
            h('td', { className: 'points' }, points === undefined ? '' : signed(points)),
            h('td', { className: 'total' }, signed(p.total)),
          );
        }),
      );
    },
  };
}
