import type { GuestSession, SessionState } from '../client/guest-session';
import type { PlayerView } from '../net/protocol';
import { setValue } from '../rules/sets';
import type { TileId } from '../rules/tiles';
import { checkTurn } from '../rules/turn';
import { moveTile, resetBoard, sortRack, syncBoard, type Board, type DropTarget } from './board-model';
import { button, h, type Screen } from './dom';
import { enableDrag } from './drag';
import { rackLayout } from './rack-layout';
import { moveErrors, texts } from './texts';
import { tileConfigButton } from './tile-config';
import { tileFactor } from './tile-style';
import { tileStyle } from './tile-theme';
import { tileView } from './tile-view';

const MESSAGE_MS = 4_000;

function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function boardScreen(session: GuestSession, onQuit: (() => void) | null): Screen<SessionState> {
  let view: PlayerView | null = null;
  let online = false;
  let board: Board | null = null;
  let receivedAt = 0;
  let dragging = false;
  /** Stand, der während des Ziehens eintraf. */
  let pending: SessionState | null = null;
  let lastReject = 0;
  let messageTimer: ReturnType<typeof setTimeout> | undefined;

  const players = h('div', { className: 'seats' });
  const pool = h('span', { className: 'pool' });
  const table = h('section', { className: 'table', onscroll: () => renderScroll() });
  const scrollBy = (direction: number) => () => table.scrollBy({ top: direction * table.clientHeight * 0.7, behavior: 'smooth' });
  const up = button('▲', scrollBy(-1));
  const down = button('▼', scrollBy(1));
  up.ariaLabel = texts.scrollUp;
  down.ariaLabel = texts.scrollDown;
  const scroller = h('div', { className: 'scroller' }, up, down);
  const turnName = h('span', { className: 'who' });
  const time = h('span', { className: 'time' });
  const status = h('span', { className: 'status' }, turnName, time);
  const message = h('p', { className: 'message', role: 'alert', hidden: true });
  const rack = h('section', { className: 'rack' });
  const reset = button(texts.reset, () => change(resetBoard(board!)));
  const draw = button(texts.draw, () => session.draw());
  const end = button(texts.endTurn, () => endTurn(), 'primary');

  const el = h(
    'main', { className: 'board' },
    h('header', { className: 'top' }, players, h('div', { className: 'row' }, pool, tileConfigButton(texts.tileConfig.short, 'quiet'), onQuit && button(texts.endEvening, onQuit, 'quiet'))),
    h('div', { className: 'area' }, table, scroller, message),
    rack,
    h(
      'div', { className: 'bar' },
      status,
      button(texts.sortNumbers, () => sort('number')),
      button(texts.sortColors, () => sort('color')),
      reset, draw, end,
    ),
    h('div', { className: 'rotate' }, h('p', {}, texts.rotate)),
  );

  const myTurn = () => view?.phase === 'playing' && view.currentId === view.you && !view.paused && online;
  const laidOut = () => board!.table.flat().filter((id) => board!.own.includes(id));

  function say(text: string): void {
    message.textContent = text;
    message.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => (message.hidden = true), MESSAGE_MS);
  }

  function change(next: Board): void {
    const tableChanged = JSON.stringify(next.table) !== JSON.stringify(board!.table);
    board = next;
    if (tableChanged) session.sendDraft(next.table);
    render();
  }

  function sort(by: 'number' | 'color'): void {
    if (board) change({ ...board, rack: sortRack(board.rack, by) });
  }

  function endTurn(): void {
    const me = view!.players.find((p) => p.id === view!.you)!;
    const check = checkTurn({ before: board!.base, after: board!.table, rack: board!.own, hasMelded: me.hasMelded, mixedRuns: board!.mixedRuns });
    if (check.ok) session.play(board!.table);
    else say(moveErrors[check.reason]);
  }

  function drop(tile: TileId, target: DropTarget | null): void {
    dragging = false;
    const turn = board!.turn;
    if (pending) {
      const state = pending;
      pending = null;
      take(state);
    }
    // Hat inzwischen der Zug gewechselt, passt das Ziel auf dem Tisch nicht mehr.
    const allowed = target && (myTurn() && board!.turn === turn ? true : target.to === 'rack' && board!.rack.includes(tile));
    if (allowed) change(moveTile(board!, tile, target));
    else render();
  }

  enableDrag(el, {
    scrollArea: table,
    canDrag: (tile) => board !== null && (myTurn() || board.rack.includes(tile)),
    onStart: () => (dragging = true),
    onEnd: drop,
  });

  function take(state: SessionState): void {
    online = state.status === 'connected';
    if (state.view && state.view !== view) {
      view = state.view;
      receivedAt = Date.now();
      board = syncBoard(board, view);
    }
    if (state.reject && state.reject.at !== lastReject) {
      lastReject = state.reject.at;
      say(moveErrors[state.reject.reason] ?? moveErrors['foreign-tile']);
    }
  }

  function renderStatus(): void {
    if (!view) return;
    const mine = view.currentId === view.you;
    const name = view.players.find((p) => p.id === view!.currentId)?.name ?? '';
    const running = view.msLeft !== null && !view.paused;
    const left = view.msLeft === null ? null : Math.max(0, view.msLeft - (running ? Date.now() - receivedAt : 0));
    turnName.textContent = mine ? texts.yourTurn : texts.theirTurn(name);
    time.textContent = left === null ? '' : clock(left);
    status.classList.toggle('mine', mine);
    status.classList.toggle('urgent', mine && left !== null && left <= 10_000);
  }

  function render(): void {
    if (!view || !board) return;
    const { own } = board;
    const me = view.players.find((p) => p.id === view!.you);
    players.replaceChildren(
      ...view.players.map((p) =>
        h(
          'span', { className: `seat${p.id === view!.currentId ? ' current' : ''}${p.active && p.connected ? '' : ' away'}` },
          h('span', { className: 'name' }, p.name),
          h('b', {}, p.active ? String(p.tileCount) : '–'),
        ),
      ),
    );
    pool.textContent = texts.pool(view.poolCount);
    const hint = me?.hasMelded ? texts.emptyTable : texts.firstMeld;
    table.replaceChildren(
      ...board.table.map((set, index) =>
        h(
          'div', { className: `set${setValue(set, board!.mixedRuns) === null ? ' invalid' : ''}`, data: { index: String(index) } },
          ...set.map((id) => tileView(id, view!.currentId === view!.you && own.includes(id) ? 'fresh' : '')),
        ),
      ),
      ...(board.table.length ? [] : [h('p', { className: 'empty' }, hint)]),
    );
    rack.replaceChildren(...board.rack.map((id) => tileView(id)));
    layoutRack();

    const can = myTurn();
    reset.disabled = !can || JSON.stringify(board.table) === JSON.stringify(board.base);
    draw.textContent = view.poolCount ? texts.draw : texts.pass;
    draw.disabled = !can || laidOut().length > 0;
    end.disabled = !can;
    // Tischsteine, die sich nicht ziehen lassen, geben das Wischen zum Scrollen frei.
    el.classList.toggle('movable', can);
    renderStatus();
    requestAnimationFrame(renderScroll);
  }

  function layoutRack(): void {
    if (!board || !rack.clientHeight) return;
    const { paddingTop, paddingBottom } = getComputedStyle(rack);
    const height = rack.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
    const { columns, scale } = rackLayout(board.rack.length, el.clientWidth, height, tileFactor(tileStyle()));
    rack.style.setProperty('--columns', String(columns));
    rack.style.setProperty('--scale', String(scale));
  }

  function renderScroll(): void {
    scroller.hidden = table.scrollHeight <= table.clientHeight + 1;
    up.disabled = table.scrollTop <= 0;
    down.disabled = table.scrollTop + table.clientHeight >= table.scrollHeight - 1;
  }

  new ResizeObserver(() => {
    layoutRack();
    renderScroll();
  }).observe(el);
  const ticker = setInterval(() => (el.isConnected ? renderStatus() : clearInterval(ticker)), 250);

  return {
    el,
    update(state) {
      if (dragging) {
        pending = state;
        return;
      }
      take(state);
      render();
    },
  };
}
