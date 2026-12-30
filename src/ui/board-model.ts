import type { PlayerView } from '../net/protocol';
import { normalizeSet } from '../rules/sets';
import { COLORS, colorOf, numberOf, type Table, type TileId } from '../rules/tiles';

export interface Board {
  turn: number;
  /** Tisch zu Zugbeginn. */
  base: Table;
  /** Tisch, wie er gerade gezeigt wird. */
  table: Table;
  /** Eigene Steine auf dem Brett in selbst gewählter Ordnung. */
  rack: TileId[];
  /** Alle eigenen Steine zu Zugbeginn. */
  own: TileId[];
  mixedRuns?: boolean;
}

export type DropTarget =
  | { to: 'set'; index: number; position: number }
  | { to: 'new-set' }
  | { to: 'rack'; position: number };

/** Nimmt den Stein heraus und fügt ihn vor der ursprünglichen Position wieder ein. */
function insertAt(list: TileId[], tile: TileId, position: number): TileId[] {
  const before = list.slice(0, position).filter((id) => id !== tile);
  const after = list.slice(position).filter((id) => id !== tile);
  return [...before, tile, ...after];
}

export function moveTile(b: Board, tile: TileId, target: DropTarget): Board {
  const without = (list: TileId[]) => list.filter((id) => id !== tile);
  const cleared = () => b.table.map(without);
  const filled = (table: Table) => table.filter((set) => set.length > 0);

  switch (target.to) {
    case 'rack':
      if (!b.own.includes(tile)) return b;
      return { ...b, table: filled(cleared()), rack: insertAt(b.rack, tile, target.position) };
    case 'new-set':
      return { ...b, table: [...filled(cleared()), [tile]], rack: without(b.rack) };
    case 'set': {
      const goal = b.table[target.index];
      if (!goal) return b;
      const table = cleared();
      table[target.index] = normalizeSet(insertAt(goal, tile, target.position), b.mixedRuns);
      return { ...b, table: filled(table), rack: without(b.rack) };
    }
  }
}

export function resetBoard(b: Board): Board {
  const missing = b.own.filter((id) => !b.rack.includes(id));
  return { ...b, table: b.base, rack: [...b.rack, ...missing] };
}

export function syncBoard(b: Board | null, view: PlayerView): Board {
  const mine = view.currentId === view.you;
  const keep = mine && b?.turn === view.turnNumber;
  const table = keep ? b.table : (view.draft ?? view.table);
  const onTable = new Set(table.flat());
  const onRack = new Set(view.rack.filter((id) => !onTable.has(id)));
  const known = (b?.rack ?? []).filter((id) => onRack.has(id));
  const added = [...onRack].filter((id) => !known.includes(id));
  return { turn: view.turnNumber, base: view.table, table, rack: [...known, ...added], own: view.rack, mixedRuns: view.mixedRuns };
}

export function sortRack(rack: TileId[], by: 'number' | 'color'): TileId[] {
  const number = (id: TileId) => numberOf(id) ?? 99;
  const color = (id: TileId) => {
    const c = colorOf(id);
    return c ? COLORS.indexOf(c) : 99;
  };
  const [first, second] = by === 'number' ? [number, color] : [color, number];
  return [...rack].sort((a, b) => first(a) - first(b) || second(a) - second(b) || a - b);
}
