import { setValue } from './sets';
import type { Table, TileId } from './tiles';

export type TurnError =
  | 'nothing-played'
  | 'invalid-set'
  | 'table-tile-missing'
  | 'foreign-tile'
  | 'meld-touched-table'
  | 'meld-too-low';

export const MIN_FIRST_MELD = 30;

export type TurnCheck = { ok: true; played: TileId[] } | { ok: false; reason: TurnError };

const key = (set: TileId[]) => [...set].sort((a, b) => a - b).join(',');

export function checkTurn(input: { before: Table; after: Table; rack: TileId[]; hasMelded: boolean; mixedRuns?: boolean }): TurnCheck {
  const fail = (reason: TurnError): TurnCheck => ({ ok: false, reason });
  const old = new Set(input.before.flat());
  const rack = new Set(input.rack);
  const now = input.after.flat();
  const nowSet = new Set(now);

  if (nowSet.size !== now.length || now.some((id) => !old.has(id) && !rack.has(id))) return fail('foreign-tile');
  if ([...old].some((id) => !nowSet.has(id))) return fail('table-tile-missing');
  const played = now.filter((id) => rack.has(id));
  if (!played.length) return fail('nothing-played');
  if (input.after.some((set) => setValue(set, input.mixedRuns) === null)) return fail('invalid-set');

  if (!input.hasMelded) {
    const oldSets = new Set(input.before.map(key));
    const fresh = input.after.filter((set) => !oldSets.has(key(set)));
    if (fresh.flat().some((id) => old.has(id))) return fail('meld-touched-table');
    if (fresh.reduce((sum, set) => sum + setValue(set, input.mixedRuns)!, 0) < MIN_FIRST_MELD) return fail('meld-too-low');
  }
  return { ok: true, played };
}
