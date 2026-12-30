import { MAX_NUMBER, colorOf, isJoker, numberOf, type TileId } from './tiles';

const isNumber = (n: number | null): n is number => n !== null;

function groupValue(set: TileId[]): number | null {
  if (set.length > 4) return null;
  const plain = set.filter((id) => !isJoker(id));
  const numbers = new Set(plain.map(numberOf));
  const colors = new Set(plain.map(colorOf));
  if (numbers.size !== 1 || colors.size !== plain.length) return null;
  return [...numbers][0]! * set.length;
}

function runValue(set: TileId[], mixed: boolean): number | null {
  const anchor = set.findIndex((id) => !isJoker(id));
  if (anchor < 0) return null;
  const color = colorOf(set[anchor]!);
  const first = numberOf(set[anchor]!)! - anchor;
  if (first < 1 || first + set.length - 1 > MAX_NUMBER) return null;
  const fits = set.every((id, i) => isJoker(id) || ((mixed || colorOf(id) === color) && numberOf(id) === first + i));
  return fits ? (set.length * (2 * first + set.length - 1)) / 2 : null;
}

/** Punktwert einer Kombination oder null, wenn sie ungültig ist. `mixed` erlaubt Reihen aus verschiedenen Farben. */
export function setValue(set: TileId[], mixed = false): number | null {
  if (set.length < 3) return null;
  const values = [groupValue(set), runValue(set, mixed)].filter(isNumber);
  return values.length ? Math.max(...values) : null;
}

/** Bringt Steine in Reihenfolge, wenn dadurch eine gültige Reihe entsteht. */
export function normalizeSet(set: TileId[], mixed = false): TileId[] {
  if (setValue(set, mixed) !== null) return set;
  const jokers = set.filter(isJoker);
  const plain = set.filter((id) => !isJoker(id)).sort((a, b) => numberOf(a)! - numberOf(b)!);
  if (!plain.length) return set;

  const result: TileId[] = [];
  let next = numberOf(plain[0]!)!;
  for (const id of plain) {
    while (next < numberOf(id)! && jokers.length) {
      result.push(jokers.shift()!);
      next++;
    }
    result.push(id);
    next = numberOf(id)! + 1;
  }
  for (const joker of jokers) {
    if (next <= MAX_NUMBER) {
      result.push(joker);
      next++;
    } else {
      result.unshift(joker);
    }
  }
  return setValue(result, mixed) !== null ? result : set;
}
