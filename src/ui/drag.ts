import type { TileId } from '../rules/tiles';
import type { DropTarget } from './board-model';

const START_PX = 6;
const EDGE_PX = 36;
const SCROLL_PX = 6;

/** Position in einer Steinreihe, auch wenn sie über mehrere Zeilen läuft. */
function positionIn(container: Element, x: number, y: number): number {
  const tiles = [...container.querySelectorAll('.tile')];
  const next = tiles.findIndex((el) => {
    const box = el.getBoundingClientRect();
    return y < box.top || (y <= box.bottom && x < box.left + box.width / 2);
  });
  return next < 0 ? tiles.length : next;
}

function targetAt(root: HTMLElement, x: number, y: number): DropTarget | null {
  const hit = document.elementFromPoint(x, y);
  if (!hit || !root.contains(hit)) return null;
  const rack = hit.closest('.rack');
  if (rack) return { to: 'rack', position: positionIn(rack, x, y) };
  const set = hit.closest<HTMLElement>('.set');
  if (set) return { to: 'set', index: Number(set.dataset.index), position: positionIn(set, x, y) };
  return hit.closest('.table') ? { to: 'new-set' } : null;
}

/** Ziehen mit Finger oder Maus. */
export function enableDrag(root: HTMLElement, o: { scrollArea: HTMLElement; canDrag: (tile: TileId) => boolean; onStart: () => void; onEnd: (tile: TileId, target: DropTarget | null) => void }): void {
  let drag: { pointer: number; tile: TileId; el: HTMLElement; ghost: HTMLElement | null; x: number; y: number; at: { x: number; y: number } } | null = null;

  const highlight = (target: DropTarget | null) => {
    root.querySelector('.drop')?.classList.remove('drop');
    if (target?.to === 'set') root.querySelector(`.set[data-index="${target.index}"]`)?.classList.add('drop');
  };

  /** Hält man einen Stein an den oberen oder unteren Rand des Tisches, scrollt er. */
  const edgeScroll = () => {
    if (!drag) return;
    const box = o.scrollArea.getBoundingClientRect();
    const { x, y } = drag.at;
    if (drag.ghost && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
      if (y < box.top + EDGE_PX) o.scrollArea.scrollTop -= SCROLL_PX;
      else if (y > box.bottom - EDGE_PX) o.scrollArea.scrollTop += SCROLL_PX;
    }
    requestAnimationFrame(edgeScroll);
  };

  root.addEventListener('pointerdown', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('.tile');
    if (drag || !el || e.button !== 0) return;
    const tile = Number(el.dataset.tile);
    if (!o.canDrag(tile)) return;
    e.preventDefault();
    drag = { pointer: e.pointerId, tile, el, ghost: null, x: e.clientX, y: e.clientY, at: { x: e.clientX, y: e.clientY } };
    requestAnimationFrame(edgeScroll);
    root.setPointerCapture(e.pointerId);
    o.onStart();
  });

  root.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    drag.at = { x: e.clientX, y: e.clientY };
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < START_PX) return;
      drag.ghost = drag.el.cloneNode(true) as HTMLElement;
      drag.ghost.classList.add('ghost');
      drag.ghost.removeAttribute('data-tile');
      root.append(drag.ghost);
      drag.el.classList.add('lifted');
    }
    drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -70%)`;
    highlight(targetAt(root, e.clientX, e.clientY));
  });

  const finish = (e: PointerEvent, cancelled: boolean) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const { tile, el, ghost } = drag;
    drag = null;
    ghost?.remove();
    el.classList.remove('lifted');
    highlight(null);
    o.onEnd(tile, ghost && !cancelled ? targetAt(root, e.clientX, e.clientY) : null);
  };
  root.addEventListener('pointerup', (e) => finish(e, false));
  root.addEventListener('pointercancel', (e) => finish(e, true));
}
