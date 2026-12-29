import { tileId, type Color } from '../src/rules/tiles';

export const t = (c: Color, n: number, copy: 0 | 1 = 0) => tileId(c, n, copy);
export const J = 104;
export const K = 105;
