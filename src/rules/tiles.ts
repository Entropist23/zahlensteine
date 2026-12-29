export type Color = 'black' | 'orange' | 'blue' | 'red';
/** 0–103 sind Zahlensteine, 104 und 105 die Joker. */
export type TileId = number;
export type Table = TileId[][];

export const COLORS: readonly Color[] = ['black', 'orange', 'blue', 'red'];
export const MAX_NUMBER = 13;
export const TILE_COUNT = 106;
const FIRST_JOKER = 104;

export const ALL_TILES: readonly TileId[] = Array.from({ length: TILE_COUNT }, (_, i) => i);

export function tileId(color: Color, number: number, copy: 0 | 1): TileId {
  return COLORS.indexOf(color) * 26 + (number - 1) * 2 + copy;
}

export function isJoker(id: TileId): boolean {
  return id >= FIRST_JOKER;
}

export function colorOf(id: TileId): Color | null {
  return isJoker(id) ? null : COLORS[Math.floor(id / 26)]!;
}

export function numberOf(id: TileId): number | null {
  return isJoker(id) ? null : Math.floor((id % 26) / 2) + 1;
}
