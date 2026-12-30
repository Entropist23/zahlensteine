import type { GameState } from '../game/game';
import { ALL_TILES, type Table } from '../rules/tiles';

export interface KeyValueStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export type TurnSeconds = 60 | 120 | null;

export interface Seat {
  playerId: string;
  /** Geheime Kennung, mit der ein Spieler auf seinen Platz zurückkommt. */
  token: string;
  name: string;
}

export interface HostSave {
  version: 1;
  roomId: string;
  hostId: string;
  turnSeconds: TurnSeconds;
  mixedRuns?: boolean;
  seats: Seat[];
  totals: Record<string, number>;
  game: GameState | null;
  draft: Table | null;
  turnLeft: number | null;
}

export const SAVE_KEY = 'zahlensteine.host';

function isComplete(game: GameState): boolean {
  const tiles = [...game.players.flatMap((p) => p.rack), ...game.table.flat(), ...game.pool, ...game.removed];
  return tiles.length === ALL_TILES.length && new Set(tiles).size === ALL_TILES.length;
}

export function loadSave(store: KeyValueStore): HostSave | null {
  try {
    const save = JSON.parse(store.getItem(SAVE_KEY) ?? 'null') as HostSave | null;
    if (save?.version !== 1 || !save.roomId || !save.totals) return null;
    if (!save.seats.some((s) => s.playerId === save.hostId)) return null;
    return save.game && !isComplete(save.game) ? null : save;
  } catch {
    return null;
  }
}

/** Nennt das Fenster, dem der gespeicherte Stand gehört. Das zuletzt geöffnete gewinnt. */
export const OWNER_KEY = 'zahlensteine.host.owner';

export function claimSave(store: KeyValueStore, owner: string): void {
  try {
    store.setItem(OWNER_KEY, owner);
  } catch {
    // Ohne Speicher gibt es auch keinen Stand, um den sich zwei Fenster streiten.
  }
}

export function ownsSave(store: KeyValueStore, owner: string): boolean {
  const current = store.getItem(OWNER_KEY);
  return current === null || current === owner;
}

export function writeSave(store: KeyValueStore, save: HostSave): void {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ohne Speicherplatz läuft die Partie weiter, nur ohne Sicherung.
  }
}
