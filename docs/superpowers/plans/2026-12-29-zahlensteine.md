# Zahlensteine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine installierbare Web-App, mit der 2 bis 4 Personen an verschiedenen Orten live nach den Original-Rummikub-Regeln spielen, ohne eigenen Server.

**Architecture:** Reine Funktionen bilden Regeln und Partie ab. Das Gerät des Gastgebers führt einen `HostRoom`, der als Einziger Züge prüft und den Stand verteilt; alle Oberflächen, auch die des Gastgebers, hängen an einer `GuestSession`. Die Verbindung steckt hinter einer kleinen Schnittstelle mit zwei Umsetzungen: im Speicher für Tests, PeerJS für den Betrieb.

**Tech Stack:** TypeScript, Vite, Vitest (jsdom), Playwright, PeerJS 1.5.5, vite-plugin-pwa. Oberfläche mit DOM-Funktionen ohne UI-Framework.

**Spec:** `docs/superpowers/specs/2026-12-29-zahlensteine-design.md`

## Global Constraints

- Projektordner ist `/home/nico/Dokumente/AI_Universium/zahlensteine`; alle Pfade unten sind relativ dazu. Nichts außerhalb ändern.
- 2 bis 4 Spieler. 106 Steine: 1–13 in Schwarz, Orange, Blau, Rot, je doppelt, plus 2 Joker. 14 Steine zum Start.
- Erste Auslage mindestens 30 Punkte, nur eigene Steine. Joker auf dem Brett zählt 30.
- Zugzeit: 60 s (Voreinstellung), 120 s oder ohne Limit; läuft erst in Zügen nach der ersten Auslage.
- PeerJS genau in Version `1.5.5`, in die App eingebaut. Keine Skripte, Schriften oder Bilder von fremden Servern.
- Alle sichtbaren Texte auf Deutsch, gesammelt in `src/ui/texts.ts`. Der App-Name ist „Zahlensteine“; „Rummikub“ und „Rummy Cup“ kommen in der App nicht vor.
- Namen nur über `textContent` anzeigen. E-Mail-Adressen weder speichern noch an Mitspieler senden.
- Die Raumkennung steht im Link hinter `#`.
- Automatische Tests nutzen nie den öffentlichen Vermittlungsdienst.
- Commit-Nachrichten enden mit `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Kein Push und keine Veröffentlichung ohne ausdrückliche Zustimmung von Nico.

## Review Focus

1. Das Mailprogramm hängt Satzzeichen oder Leerzeichen an den Link: Der Beitritt klappt trotzdem. (Task 7)
2. Ein doppelter Tipp oder eine verspätete Nachricht trifft erst im nächsten Zug ein: Sie löst dort nichts aus. (Task 5)
3. Während jemand sein Brett ordnet, trifft ein neuer Stand ein: Die eigene Anordnung bleibt erhalten. (Task 8)
4. Zwei Personen heißen gleich, oder ein Name ist leer oder sehr lang: Alle bleiben unterscheidbar, das Layout bleibt heil. (Task 5)
5. Derselbe Platz wird in zwei Tabs geöffnet: Der neuere Tab übernimmt, der ältere meldet das und verbindet sich nicht dagegen an. (Task 6)

## Dateien

| Pfad | Verantwortung |
|---|---|
| `src/rules/tiles.ts`, `sets.ts`, `turn.ts`, `scoring.ts` | Steine, Kombinationen, Zugprüfung, Wertung |
| `src/game/game.ts` | Zustand und Ablauf einer Partie |
| `src/net/protocol.ts` | Nachrichten, Prüfung eingehender Daten |
| `src/net/transport.ts`, `memory-transport.ts`, `peer-transport.ts`, `config.ts` | Verbindung |
| `src/host/host-room.ts`, `src/host/save.ts` | Raum, Plätze, Zugzeit, Speichern |
| `src/client/guest-session.ts` | Sitzung eines Spielers, Wiederverbinden |
| `src/ui/*` | Bildschirme, Brettmodell, Ziehen, Texte |
| `tests/**` spiegelt `src/**`; `e2e/**` | Tests |

---

### Task 1: Projektgerüst, Steine und Kombinationen

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html`, `src/main.ts`, `src/rules/tiles.ts`, `src/rules/sets.ts`
- Test: `tests/rules/sets.test.ts`

**Interfaces:**
- Produces:
  - `type Color = 'black' | 'orange' | 'blue' | 'red'`; `COLORS` in dieser Reihenfolge; `type TileId = number` (0–105); `type Table = TileId[][]`
  - `tileId(color: Color, number: number, copy: 0 | 1): TileId` = `colorIndex * 26 + (number - 1) * 2 + copy`; Joker sind 104 und 105
  - `isJoker(id): boolean`, `colorOf(id): Color | null`, `numberOf(id): number | null` (Joker: `null`), `ALL_TILES: TileId[]`
  - `setValue(set: TileId[]): number | null`: Punktwert oder `null`, wenn ungültig; bei mehreren Deutungen der höchste Wert
  - `normalizeSet(set: TileId[]): TileId[]`

- [ ] **Step 1: Gerüst anlegen.** `git init`, dann `npm install -D typescript vite vitest jsdom @playwright/test vite-plugin-pwa peer` und `npm install --save-exact peerjs@1.5.5`. TypeScript mit `strict` und `noUncheckedIndexedAccess`. Skripte: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `e2e` (`playwright test`). Vite mit `base: './'`, Vitest mit `include: ['tests/**/*.test.ts']`. `.gitignore`: `node_modules`, `dist`, `test-results`, `playwright-report`.

- [ ] **Step 2: Fehlschlagende Tests schreiben**

```ts
const t = (c: Color, n: number, copy: 0 | 1 = 0) => tileId(c, n, copy);
const J = 104, K = 105;

test('106 verschiedene Steine', () => expect(new Set(ALL_TILES).size).toBe(106));
test.each([
  ['Dreiergruppe', [t('black', 8), t('red', 8), t('blue', 8)], 24],
  ['Vierergruppe', [t('black', 1), t('red', 1), t('blue', 1), t('orange', 1)], 4],
  ['Reihe', [t('blue', 9), t('blue', 10), t('blue', 11)], 30],
  ['ganze Farbe', Array.from({ length: 13 }, (_, i) => t('red', i + 1)), 91],
  ['Joker vorn', [J, t('red', 11), t('red', 12)], 33],
  ['Joker mittig', [t('red', 4), J, t('red', 6)], 15],
  ['Joker in Gruppe', [t('red', 10), t('blue', 10), J], 30],
  ['zwei Joker, höhere Deutung', [J, K, t('red', 5)], 15],
])('gültig: %s', (_n, set, value) => expect(setValue(set)).toBe(value));
test.each([
  ['zu kurz', [t('red', 1), t('red', 2)]],
  ['Farbe doppelt', [t('red', 8), t('red', 8, 1), t('blue', 8)]],
  ['fünf Steine in Gruppe', [t('black', 1), t('red', 1), t('blue', 1), t('orange', 1), J]],
  ['13 auf 1', [t('red', 12), t('red', 13), t('red', 1)]],
  ['Joker vor der 1', [J, t('red', 1), t('red', 2)]],
  ['Joker nach der 13', [t('red', 12), t('red', 13), J]],
  ['Farbmix', [t('red', 1), t('blue', 2), t('red', 3)]],
])('ungültig: %s', (_n, set) => expect(setValue(set)).toBeNull());
test('normalizeSet ordnet Reihen, füllt Lücken mit Jokern und lässt Gültiges stehen', () => {
  expect(normalizeSet([t('red', 5), t('red', 4), t('red', 6)])).toEqual([t('red', 4), t('red', 5), t('red', 6)]);
  expect(normalizeSet([t('red', 4), t('red', 6), J])).toEqual([t('red', 4), J, t('red', 6)]);
  expect(normalizeSet([t('red', 12), t('red', 13), J])).toEqual([J, t('red', 12), t('red', 13)]);
  expect(normalizeSet([J, t('red', 4), t('red', 5)])).toEqual([J, t('red', 4), t('red', 5)]);
  expect(normalizeSet([t('red', 4), t('blue', 9)])).toEqual([t('red', 4), t('blue', 9)]);
});
```

- [ ] **Step 3:** `npx vitest run tests/rules/sets.test.ts` → FAIL (Module fehlen).
- [ ] **Step 4: `tiles.ts` und `sets.ts` umsetzen.** `normalizeSet`: Ist die Eingabe gültig, unverändert zurückgeben. Sonst Zahlensteine aufsteigend sortieren, Lücken mit Jokern füllen, übrige Joker hinten und erst nach der 13 vorn anlegen. Ist das Ergebnis gültig, zurückgeben, sonst die Eingabe.
- [ ] **Step 5:** `npm test` → PASS, `npm run build` → ohne Fehler.
- [ ] **Step 6: Commit** `feat: Steine und Kombinationen`

### Task 2: Zugprüfung und Wertung

**Files:** Create `src/rules/turn.ts`, `src/rules/scoring.ts`; Test `tests/rules/turn.test.ts`, `tests/rules/scoring.test.ts`

**Interfaces:**
- Consumes: Task 1
- Produces:
  - `type TurnError = 'nothing-played' | 'invalid-set' | 'table-tile-missing' | 'foreign-tile' | 'meld-touched-table' | 'meld-too-low'`
  - `checkTurn(i: { before: Table; after: Table; rack: TileId[]; hasMelded: boolean }): { ok: true; played: TileId[] } | { ok: false; reason: TurnError }`
  - `rackValue(rack: TileId[]): number`
  - `scoreWin(racks: Record<string, TileId[]>, winnerId: string): Record<string, number>`
  - `scoreBlocked(racks: Record<string, TileId[]>): { winnerIds: string[]; points: Record<string, number> }`

- [ ] **Step 1: Fehlschlagende Tests schreiben.** `t`, `J` wie in Task 1, in `tests/helpers.ts` ausgelagert. Je ein Test pro Zeile:

| Test | Erwartung |
|---|---|
| Erste Auslage Blau 9-10-11 | `ok`, `played` hat 3 Steine |
| Erste Auslage Blau 8-9-10 (27) | `meld-too-low` |
| Erste Auslage aus zwei Kombinationen, 12 + 18 Punkte | `ok` |
| Erste Auslage 30 Punkte, zusätzlich eigener Stein an Tischreihe | `meld-touched-table` |
| Erste Auslage, Tischkombinationen nur anders angeordnet | `ok` |
| Nach erster Auslage: Rot 3 an Tischreihe Rot 4-5-6 | `ok` |
| Reihe Rot 4 bis 8 mit eigener zweiter Rot 6 in 4-5-6 und 6-7-8 geteilt | `ok` |
| Vierten Stein einer Gruppe in eigene Reihe übernommen | `ok` |
| Joker aus Gruppe `[Rot 8, Blau 8, J]` durch eigene Schwarz 8 ersetzt, Joker mit zwei eigenen Steinen neu ausgelegt | `ok` |
| Joker durch einen Tischstein ersetzt (vierter Stein einer Nachbargruppe), neu ausgelegt, ein eigener Stein gespielt | `ok` |
| Joker ersetzt, aber nicht wieder ausgelegt | `table-tile-missing` |
| Nur Tisch umgebaut | `nothing-played` |
| Einzelner Stein übrig | `invalid-set` |
| Stein, der weder auf Tisch noch Brett war; ebenso ein Stein doppelt | `foreign-tile` |

```ts
test('Wertung', () => {
  expect(rackValue([t('red', 5), J])).toBe(35);
  expect(scoreWin({ a: [], b: [t('red', 5)], c: [J] }, 'a')).toEqual({ a: 35, b: -5, c: -30 });
  expect(scoreBlocked({ a: [t('red', 5)], b: [t('red', 12)], c: [t('blue', 10)] }))
    .toEqual({ winnerIds: ['a'], points: { a: 12, b: -7, c: -5 } });
  expect(scoreBlocked({ a: [t('red', 5)], b: [t('blue', 5)], c: [t('blue', 10)] }))
    .toEqual({ winnerIds: ['a', 'b'], points: { a: 2, b: 2, c: -5 } });
});
```

- [ ] **Step 2:** Tests laufen lassen → FAIL.
- [ ] **Step 3: Umsetzen.** Prüfreihenfolge: `foreign-tile`, `table-tile-missing`, `nothing-played`, `invalid-set`, `meld-touched-table`, `meld-too-low`.
- [ ] **Step 4:** `npm test` → PASS. **Step 5: Commit** `feat: Zugprüfung und Wertung`

### Task 3: Partie

**Files:** Create `src/game/game.ts`; Test `tests/game/game.test.ts`

**Interfaces:**
- Consumes: Tasks 1 und 2
- Produces:

```ts
type Rng = () => number; // [0, 1)
interface PlayerState { id: string; name: string; rack: TileId[]; hasMelded: boolean; active: boolean }
interface GameResult { reason: 'rack-empty' | 'blocked' | 'aborted'; winnerIds: string[]; points: Record<string, number> }
interface GameState {
  players: PlayerState[]; currentId: string; turnNumber: number; table: Table;
  pool: TileId[]; removed: TileId[]; passes: number; result: GameResult | null;
}
type MoveError = TurnError | 'not-your-turn' | 'game-over';
type Outcome = { ok: true; state: GameState } | { ok: false; reason: MoveError };
createGame(players: { id: string; name: string }[], rng: Rng): GameState
playTurn(state: GameState, playerId: string, after: Table): Outcome
drawTile(state: GameState, playerId: string): Outcome      // leerer Vorrat = passen
timeOut(state: GameState, playerId: string, draft: Table | null): Outcome
removePlayer(state: GameState, playerId: string): GameState
```

- [ ] **Step 1: Fehlschlagende Tests schreiben** (Zustände für Sonderfälle direkt als Objekt bauen):
  - `createGame`: 14 Steine je Spieler, Vorrat 106 − 14·n für n = 2, 3, 4, `turnNumber` 1; 1 oder 5 Spieler werfen einen Fehler; wer beim Ziehen die höchste Zahl hat, beginnt; Joker beim Ziehen und Gleichstand führen zu erneutem Ziehen der Betroffenen.
  - `playTurn`: setzt `hasMelded`, `passes` auf 0, erhöht `turnNumber`, gibt an den nächsten aktiven Spieler weiter; letzter Stein → `rack-empty`; falscher Spieler → `not-your-turn`; nach dem Ende → `game-over`; der Eingabezustand bleibt unverändert.
  - `drawTile`: Vorrat −1, Brett +1; bei leerem Vorrat `passes` +1; passen alle aktiven Spieler nacheinander → `blocked`.
  - `timeOut`: gültiger Entwurf → wie `playTurn`; ungültiger, veränderter Entwurf → Tisch unverändert, +3 Steine; `null` oder unveränderter Tisch → +1 Stein; Vorrat 2 bei Strafe 3 → +2; leerer Vorrat → zählt als Passen.
  - `removePlayer`: Steine wandern nach `removed`, `passes` auf 0, war er am Zug, folgt der nächste; er erscheint nicht in `points`; bleibt einer übrig → `aborted` mit 0 Punkten.
  - Simulation: je 50 Partien mit 2, 3 und 4 Spielern und festem Startwert. Ein Testspieler legt Kombinationen vom Brett aus, sonst zieht er. Nach jedem Zug sind Bretter, Tisch, Vorrat und `removed` zusammen genau die 106 verschiedenen Steine; jede Partie endet.
- [ ] **Step 2:** Tests → FAIL. **Step 3: Umsetzen**, Mischen mit Fisher-Yates über `rng`. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: Ablauf einer Partie`

### Task 4: Nachrichten und Testverbindung

**Files:** Create `src/net/protocol.ts`, `src/net/transport.ts`, `src/net/memory-transport.ts`; Test `tests/net/protocol.test.ts`, `tests/net/memory-transport.test.ts`

**Interfaces:**
- Produces:

```ts
const PROTOCOL_VERSION = 1;
type ClientMessage =
  | { type: 'hello'; v: number; name: string; seat: string | null }
  | { type: 'draft'; turn: number; table: Table }
  | { type: 'play'; turn: number; table: Table }
  | { type: 'draw'; turn: number }
  | { type: 'ping' };
type CloseReason = 'version' | 'full' | 'removed' | 'ended' | 'replaced';
type HostMessage =
  | { type: 'welcome'; seat: string } | { type: 'need-name' } | { type: 'wait-seat' }
  | { type: 'view'; view: PlayerView } | { type: 'reject'; reason: MoveError }
  | { type: 'closed'; reason: CloseReason } | { type: 'pong' };
interface PlayerView {
  you: string; hostId: string; phase: 'lobby' | 'playing' | 'finished';
  players: { id: string; name: string; tileCount: number; hasMelded: boolean; connected: boolean; active: boolean; total: number }[];
  currentId: string | null; turnNumber: number; table: Table; draft: Table | null;
  rack: TileId[]; poolCount: number; msLeft: number | null; paused: boolean; result: GameResult | null;
}
parseClientMessage(raw: unknown): ClientMessage | null
parseHostMessage(raw: unknown): HostMessage | null

interface Connection { send(msg: unknown): void; close(): void; onMessage(cb: (raw: unknown) => void): void; onClose(cb: () => void): void }
interface HostTransport { open(roomId: string): Promise<void>; onConnection(cb: (c: Connection) => void): void; close(): void }
interface GuestTransport { connect(roomId: string): Promise<Connection> }
type ConnectProblem = 'host-unavailable' | 'broker-down' | 'blocked';
class ConnectError extends Error { problem: ConnectProblem }
class MemoryNetwork { host(): HostTransport; guest(): GuestTransport; dropAll(): void }
```

- [ ] **Step 1: Fehlschlagende Tests schreiben.** `parseClientMessage` liefert `null` für `null`, `'x'`, `{}`, unbekannten Typ, Steine außerhalb 0–105, Kommazahlen, mehr als 106 Steine insgesamt, Name über 200 Zeichen; gültige Nachrichten kommen ohne Zusatzfelder zurück. Eine `hello`-Nachricht mit fremder Versionsnummer bleibt lesbar, damit der Gastgeber antworten kann. `parseHostMessage` prüft ebenso `closed` und `view`. Speichernetz: Nachrichten kommen asynchron und als Kopie an, `dropAll` löst auf beiden Seiten `onClose` aus, Verbinden ohne Gastgeber wirft `ConnectError` mit `host-unavailable`.
- [ ] **Step 2:** Tests → FAIL. **Step 3:** Umsetzen. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: Nachrichten und Testverbindung`

### Task 5: Raum des Gastgebers

**Files:** Create `src/host/host-room.ts`, `src/host/save.ts`; Test `tests/host/host-room.test.ts`

**Interfaces:**
- Consumes: Tasks 3 und 4
- Produces:

```ts
interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
type TurnSeconds = 60 | 120 | null;
interface AdminState { waiting: { requestId: string; name: string }[]; freeSeats: { playerId: string; name: string }[] }
class HostRoom {
  constructor(o: { transport: HostTransport; store: KeyValueStore; rng: Rng; randomId: () => string; roomId: string; hostName: string; turnSeconds: TurnSeconds })
  static restore(o: { transport: HostTransport; store: KeyValueStore; rng: Rng; randomId: () => string }): HostRoom | null
  readonly roomId: string; readonly hostSeat: string;
  open(): Promise<void>
  localTransport(): GuestTransport
  onAdmin(cb: (a: AdminState) => void): void
  startGame(): void            // auch für die nächste Partie
  removePlayer(playerId: string): void
  assignSeat(requestId: string, playerId: string): void
  endEvening(): void
}
loadSave(store: KeyValueStore): HostSave | null   // Schlüssel 'zahlensteine.host'
```

Zeiten über `Date.now`, `setTimeout`, `setInterval`; Tests nutzen `vi.useFakeTimers()`. Ein Gast gilt nach 15 s ohne Nachricht als getrennt.

- [ ] **Step 1: Fehlschlagende Tests schreiben** (mit `MemoryNetwork`):
  - **Beitritt:** Der Gastgeber und drei Gäste sitzen im Warteraum, der vierte Gast erhält `closed: full`. Fremde Version → `closed: version`. Start mit einer Person tut nichts. Entfernen im Warteraum → `closed: removed`.
  - **Namen:** `'  Anna '` wird `Anna`; ein zweiter `Anna` wird `Anna 2`; ein leerer Name erhält `need-name`; Namen werden auf 20 Zeichen gekürzt.
  - **Geheimhaltung:** Keine an Gast B gesendete Nachricht enthält Steine von A oder den Inhalt des Vorrats oder die Platzkennung eines anderen.
  - **Züge:** Ein gültiger Zug erreicht alle, ein ungültiger liefert nur dem Absender `reject`. `play`, `draw` und `draft` mit falscher `turn` werden ohne Wirkung und ohne Antwort verworfen. Zwei schnelle `draw` ziehen genau einen Stein.
  - **Entwurf:** Ein `draft` des Spielers am Zug erscheint bei allen als `view.draft`. Entwürfe anderer Spieler oder mit Steinen, die nicht auf Tisch oder Brett liegen, werden ignoriert.
  - **Zugzeit:** Vor der ersten Auslage ist `msLeft` `null`. Danach läuft sie nach 60 s ab und ruft `timeOut` mit dem letzten Entwurf auf. `turnSeconds: null` läuft nie ab.
  - **Unterbrechung:** Trennt sich ein Gast, ist `paused` wahr, die Restzeit bleibt stehen und Züge werden nicht angenommen. Mit derselben Platzkennung kommt er auf seinen Platz zurück, und die Zeit läuft mit dem Rest weiter. Verbindet sich derselbe Platz doppelt, erhält die ältere Verbindung `closed: replaced`.
  - **Neuer Browser:** `hello` ohne Platz während der Partie → `wait-seat` und Eintrag in `waiting`. `assignSeat` auf einen getrennten Platz sendet `welcome` mit neuer Kennung, die alte gilt nicht mehr. Auf einen verbundenen Platz geht es nicht.
  - **Ausscheiden:** `removePlayer` in der Partie hebt die Pause auf.
  - **Speichern:** Nach jeder Änderung gespeichert. `restore` liefert Raumkennung, Bretter, Entwurf, Restzeit, Gesamtpunkte und Plätze wieder, zunächst pausiert. Beschädigter Speicherinhalt → `null`. `endEvening` sendet `closed: ended` und löscht den Stand.
  - **Mehrere Partien:** Punkte summieren sich in `total`.
- [ ] **Step 2:** Tests → FAIL. **Step 3:** Umsetzen; jede Zustandsänderung läuft durch eine Methode, die speichert und verteilt. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: Raum des Gastgebers`

### Task 6: Sitzung eines Spielers

**Files:** Create `src/client/guest-session.ts`; Test `tests/client/guest-session.test.ts`

**Interfaces:**
- Consumes: Tasks 4 und 5
- Produces:

```ts
interface SessionState {
  status: 'connecting' | 'need-name' | 'wait-seat' | 'connected' | 'reconnecting' | 'closed';
  problem: ConnectProblem | null; view: PlayerView | null;
  closeReason: CloseReason | null; reject: { reason: MoveError; at: number } | null;
}
class GuestSession {
  constructor(o: { transport: GuestTransport; store: KeyValueStore; roomId: string; seat?: string })
  start(): void; stop(): void
  join(name: string): void
  sendDraft(table: Table): void   // höchstens alle 150 ms, der letzte Stand geht immer raus
  play(table: Table): void; draw(): void
  onChange(cb: (s: SessionState) => void): void
}
```

Platzkennung unter `zahlensteine.seat.<roomId>`. `ping` alle 5 s, Trennung nach 15 s ohne Nachricht, neuer Versuch alle 2 s.

- [ ] **Step 1: Fehlschlagende Tests schreiben:** Beitritt mit Name führt zu `connected` samt `view`; gespeicherte Kennung führt ohne Namensfrage auf den alten Platz; nach `dropAll` Wechsel zu `reconnecting` und automatische Rückkehr; ohne Gastgeber `problem: 'host-unavailable'` und weitere Versuche; nach jedem `closed`, auch `replaced`, keine weiteren Versuche; 10 schnelle `sendDraft` ergeben höchstens 2 Nachrichten, die letzte mit dem letzten Stand; ein noch wartender Entwurf wird bei `play` und `draw` verworfen; Gastgeber und Gast spielen über `localTransport` und Speichernetz einen vollständigen Zugwechsel.
- [ ] **Step 2:** Tests → FAIL. **Step 3:** Umsetzen. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: Spielersitzung mit Wiederverbinden`

### Task 7: Internetverbindung, Einladung und Warteraum

**Files:**
- Create: `src/net/config.ts`, `src/net/peer-transport.ts`, `src/ui/texts.ts`, `src/ui/invite.ts`, `src/ui/app.ts`, `src/ui/start-screen.ts`, `src/ui/lobby-screen.ts`, `src/ui/style.css`, `playwright.config.ts`, `e2e/helpers.ts`
- Modify: `src/main.ts`
- Test: `tests/ui/invite.test.ts`, `e2e/join.spec.ts`

**Interfaces:**
- Consumes: Tasks 4 bis 6
- Produces:
  - `peerOptions(): PeerOptions`: leer (= öffentlicher Dienst), außer `VITE_PEER_HOST`/`VITE_PEER_PORT` sind beim Bauen gesetzt
  - `class PeerHostTransport implements HostTransport`, `class PeerGuestTransport implements GuestTransport`
  - `newRoomId(): string` = `'zs-'` + 32 Hexzeichen aus `crypto.getRandomValues`
  - `inviteLink(base: string, roomId: string): string`, `roomIdFromHash(hash: string): string | null`, `mailtoLink(o: { to: string[]; hostName: string; link: string }): string`, `parseEmails(fields: string[]): { ok: string[]; invalid: string[] }`
  - `e2e/helpers.ts`: `hostGame(page, name, turnLimit?)` liefert den Link, `joinGame(page, link, name)`

- [ ] **Step 1: Fehlschlagende Unit-Tests schreiben**

```ts
const id = 'zs-' + 'a'.repeat(32);
test('Link hin und zurück', () => {
  expect(inviteLink('https://x.test/spiel/', id)).toBe(`https://x.test/spiel/#${id}`);
  for (const h of [`#${id}`, `#${id}.`, `#${id}%20`, `#${id}>`]) expect(roomIdFromHash(h)).toBe(id);
  expect(roomIdFromHash('#foo')).toBeNull();
});
test('Mail mit Umlauten und Sonderzeichen', () => {
  const m = mailtoLink({ to: ['a@x.test', 'b@x.test'], hostName: 'Jörg & Co', link: `https://x.test/#${id}` });
  expect(m.startsWith('mailto:a@x.test,b@x.test?subject=')).toBe(true);
  expect(m).not.toContain('+');
  expect(decodeURIComponent(m.split('&body=')[1]!)).toContain(`https://x.test/#${id}`);
  expect(decodeURIComponent(m)).toContain('Jörg & Co');
});
test('Adressen', () => expect(parseEmails([' a@x.test ', '', 'kaputt'])).toEqual({ ok: ['a@x.test'], invalid: ['kaputt'] }));
```

- [ ] **Step 2: Fehlschlagenden Browsertest schreiben.** Playwright startet `npx peerjs --port 9000` und die mit `VITE_PEER_HOST=localhost`, `VITE_PEER_PORT=9000` gebaute App; Chromium, Querformat 844×390. Tests: Drei Fenster mit getrennten Browserkontexten treffen sich im Warteraum und sehen dieselben Namen; ein ungültiger Link zeigt den Startbildschirm mit Hinweis; ein Link zu einem geschlossenen Raum zeigt „Warte auf den Gastgeber“.
- [ ] **Step 3:** `npm test` und `npx playwright test e2e/join.spec.ts` → FAIL. Fehlt der Playwright-Browser, `channel` bzw. `executablePath` auf `/usr/bin/chromium` setzen.
- [ ] **Step 4: Verbindung umsetzen.** `serialization: 'json'`, `reliable: true`. Zuordnung der PeerJS-Fehler: `peer-unavailable` → `host-unavailable`; `network`, `server-error`, `socket-error`, `socket-closed` → `broker-down`; Datenkanal nach 15 s nicht offen → `blocked`. Der Gastgeber versucht bei `unavailable-id` 30 s lang alle 2 s erneut zu öffnen und ruft bei `disconnected` `reconnect()` auf; bestehende Spielverbindungen bleiben dabei offen.
- [ ] **Step 5: Bildschirme umsetzen.** Start: Name, drei E-Mail-Felder, Zugzeit (1 Minute vorgewählt), „Spiel eröffnen“; gibt es einen gespeicherten Stand, zuerst „Weiterspielen“ oder „Verwerfen“. Warteraum: „Einladung per E-Mail öffnen“, „Link kopieren“, Teilnehmerliste mit „Entfernen“, „Spiel starten“ ab 2 Personen. Öffnet der Gastgeber den eigenen Link, landet er in seinem gespeicherten Raum statt als Gast. Texte je Störung nach Abschnitt 7 des Entwurfs.
- [ ] **Step 6:** Beide Testläufe → PASS. **Step 7: Commit** `feat: Einladung und Warteraum`

### Task 8: Spieltisch und Bedienung

**Files:** Create `src/ui/board-model.ts`, `src/ui/board-screen.ts`, `src/ui/drag.ts`, `src/ui/tile-view.ts`; Modify `src/ui/app.ts`, `src/ui/style.css`, `src/ui/texts.ts`; Test `tests/ui/board-model.test.ts`, `e2e/board.spec.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 6, 7
- Produces:

```ts
interface Board { base: Table; table: Table; rack: TileId[]; own: TileId[] } // own = alle Steine des Spielers zu Zugbeginn
type DropTarget = { to: 'set'; index: number; position: number } | { to: 'new-set' } | { to: 'rack'; position: number };
moveTile(b: Board, tile: TileId, target: DropTarget): Board
resetBoard(b: Board): Board
syncBoard(b: Board | null, view: PlayerView): Board
sortRack(rack: TileId[], by: 'number' | 'color'): TileId[]
```

- [ ] **Step 1: Fehlschlagende Unit-Tests schreiben:** Stein vom Brett in neue Kombination und zurück; Tischstein aufs Brett → unverändert; leere Kombinationen verschwinden, auch wenn das Ziel dahinter liegt; Zielkombination läuft durch `normalizeSet`; `resetBoard` stellt den Tisch wieder her und behält die Brettordnung; `syncBoard` behält bei neuem Stand die eigene Reihenfolge, hängt neue Steine hinten an, behält im selben Zug den eigenen Entwurf und übernimmt nach einem Neuladen `view.draft`; Sortieren nach Zahl (dann Farbe) und Farbe (dann Zahl), Joker hinten.
- [ ] **Step 2: Fehlschlagende Browsertests schreiben:** Der Spieler am Zug zieht einen Stein mit der Maus auf den Tisch, der Mitspieler sieht ihn; „Zug beenden“ meldet „Eine Kombination ist noch nicht gültig.“; „Zurücksetzen“ räumt bei beiden auf; „Ziehen“ gibt den Zug weiter. Dasselbe Ziehen mit Touch-Ereignissen. Bei 844×390 sind alle Knöpfe und das Brett mit 14 Steinen sichtbar. Hochformat zeigt den Drehhinweis nur auf Geräten mit Touch.
- [ ] **Step 3:** Tests → FAIL.
- [ ] **Step 4: Umsetzen.** Pointer Events mit `setPointerCapture`; Greiffläche je Stein mindestens 40×48 px; `touch-action: none` auf Steinen, der Tisch scrollt über freie Flächen. Trifft während des Ziehens ein neuer Stand ein, wird er erst nach dem Loslassen gezeichnet. Jeder Stein hat neben der Farbe ein Symbol: Schwarz ●, Orange ▲, Blau ■, Rot ◆; Joker ★. Ungültige Kombinationen erhalten einen gestrichelten Rahmen. Vor dem Senden prüft `checkTurn` lokal und zeigt den Grund. Bei leerem Vorrat heißt „Ziehen“ „Passen“. Liegt schon ein eigener Stein aus, ist „Ziehen“ gesperrt, bis zurückgesetzt wurde.
- [ ] **Step 5:** Beide Testläufe → PASS. **Step 6: Commit** `feat: Spieltisch`

### Task 9: Abrechnung, Störungen und Gastgeberfunktionen

**Files:** Create `src/ui/result-screen.ts`, `src/ui/overlays.ts`, `src/ui/wake-lock.ts`; Modify `src/ui/app.ts`, `src/ui/texts.ts`; Test `e2e/interruptions.spec.ts`, `e2e/full-game.spec.ts`

**Interfaces:**
- Consumes: Tasks 5 bis 8
- Produces: `keepAwake(on: boolean): void`; fordert den Wake Lock bei `visibilitychange` neu an und schweigt, wenn das Gerät ihn nicht kann

- [ ] **Step 1: Fehlschlagende Browsertests schreiben**
  - **Ganze Partie:** zwei Spieler ohne Zeitlimit ziehen abwechselnd den Vorrat von 78 Steinen leer und passen je einmal. Beide sehen dieselbe Abrechnung, die Punkte ergeben zusammen 0. „Nächste Partie“ startet mit 14 Steinen, der Gesamtstand bleibt.
  - **Gast lädt neu:** Beim Gastgeber erscheint die Pause, danach geht es mit denselben Steinen weiter.
  - **Gastgeber lädt neu:** „Weiterspielen“ bringt beide in denselben Stand.
  - **Neuer Browser:** Ein Gast kommt ohne Platzkennung zurück, der Gastgeber weist den freien Platz zu.
  - **Ohne ihn weiter:** Bei drei Spielern schließt einer; nach Rückfrage geht es zu zweit weiter.
- [ ] **Step 2:** Tests → FAIL. **Step 3:** Umsetzen. „Ohne … weiterspielen“ und „Spielabend beenden“ fragen vorher nach. **Step 4:** `npm test && npm run e2e` → PASS.
- [ ] **Step 5: Commit** `feat: Abrechnung und Störungen`

### Task 10: Installierbare App, Anleitung und Gerätetest

**Files:** Create `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `.github/workflows/pages.yml`, `README.md`, `docs/geraetetest.md`; Modify `vite.config.ts`, `index.html`; Test `e2e/pwa.spec.ts`

- [ ] **Step 1: Fehlschlagenden Test schreiben:** Das Manifest nennt „Zahlensteine“, `display: standalone`, `orientation: landscape` und relative Pfade (`start_url: './'`); nach dem ersten Laden öffnet der Startbildschirm auch offline; im gebauten Ordner `dist` kommt „Rummikub“ nicht vor; beim Öffnen gehen keine Anfragen an fremde Server.
- [ ] **Step 2:** Test → FAIL. **Step 3:** `vite-plugin-pwa` mit `registerType: 'prompt'` einrichten, damit sich die App nie mitten in der Partie aktualisiert; der Hinweis „Neue Version – neu laden“ erscheint nur auf dem Startbildschirm. Eigenes schlichtes Symbol.
- [ ] **Step 4:** `npm test && npm run e2e && npm run build` → PASS.
- [ ] **Step 5: Texte schreiben.** `README.md` auf Deutsch: spielen, installieren (Android, Linux, Windows), lokal starten, bei GitHub Pages veröffentlichen, Vermittlungsdienst austauschen, bekannte Grenzen. `docs/geraetetest.md`: Prüfliste Handy im Mobilfunk gegen PC im WLAN, von der Einladung bis zur Abrechnung, einmal mit 30 s Flugmodus, einmal mit Wechsel des Gastgebers ins Mailprogramm. Der Workflow baut, testet und veröffentlicht `dist` nur bei manuellem Start.
- [ ] **Step 6: Commit** `feat: installierbare App und Anleitung`
- [ ] **Step 7: Anhalten.** Nico legt das GitHub-Konto selbst an, falls nötig, und stimmt der Veröffentlichung ausdrücklich zu. Danach den Gerätetest gemeinsam durchgehen. Erst wenn er besteht, ist die erste Version fertig.
