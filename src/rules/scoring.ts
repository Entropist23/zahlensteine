import { numberOf, type TileId } from './tiles';

export const JOKER_PENALTY = 30;

type Racks = Record<string, TileId[]>;

export function rackValue(rack: TileId[]): number {
  return rack.reduce((sum, id) => sum + (numberOf(id) ?? JOKER_PENALTY), 0);
}

/** Jemand hat sein Brett geleert. */
export function scoreWin(racks: Racks, winnerId: string): Record<string, number> {
  const points: Record<string, number> = {};
  let sum = 0;
  for (const [id, rack] of Object.entries(racks)) {
    if (id === winnerId) continue;
    const value = rackValue(rack);
    points[id] = 0 - value;
    sum += value;
  }
  points[winnerId] = sum;
  return points;
}

/** Vorrat leer und niemand legt mehr aus: Es zählt die Differenz zum Besten. */
export function scoreBlocked(racks: Racks): { winnerIds: string[]; points: Record<string, number> } {
  const values = Object.entries(racks).map(([id, rack]) => ({ id, value: rackValue(rack) }));
  const best = Math.min(...values.map((v) => v.value));
  const winnerIds = values.filter((v) => v.value === best).map((v) => v.id);
  const sum = values.reduce((acc, v) => acc + v.value - best, 0);
  const share = Math.floor(sum / winnerIds.length);
  const points = Object.fromEntries(values.map((v) => [v.id, v.value === best ? share : best - v.value]));
  return { winnerIds, points };
}
