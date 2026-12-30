/** Maße eines Steins in style.css, in Pixeln. */
export const TILE_W = 40;
export const TILE_H = 48;
export const GAP = 4;

const SCALES = [1, 0.9, 0.8, 0.7, 0.6];
/** Höchstens so viel der Breite bekommt der Stapel, der Rest bleibt dem Tisch. */
const MAX_SHARE = 0.4;

/** Teilt den Stapel am rechten Rand in Spalten ein. Sehr viele Steine werden kleiner statt verdeckt. */
export function rackLayout(count: number, boardWidth: number, rackHeight: number): { columns: number; scale: number } {
  let columns = 1;
  let scale = 1;
  for (scale of SCALES) {
    const most = Math.max(1, Math.floor((boardWidth * MAX_SHARE) / (TILE_W * scale + GAP)));
    const rows = Math.max(1, Math.floor(rackHeight / (TILE_H * scale + GAP)));
    const usual = Math.min(6, Math.max(3, Math.floor((boardWidth * 0.22) / TILE_W)));
    const needed = Math.ceil(count / rows);
    columns = Math.min(most, Math.max(needed, usual));
    if (needed <= most) break;
  }
  return { columns, scale };
}
