import type { MoveError } from '../game/game';
import type { CloseReason } from '../net/protocol';
import type { ConnectProblem } from '../net/transport';

export const APP_NAME = 'Zahlensteine';

export const moveErrors: Record<MoveError, string> = {
  'nothing-played': 'Lege mindestens einen eigenen Stein aus oder ziehe.',
  'invalid-set': 'Eine Kombination ist noch nicht gültig.',
  'table-tile-missing': 'Alle Steine vom Tisch müssen wieder ausliegen.',
  'foreign-tile': 'Dieser Zug passt nicht zum Spielstand.',
  'meld-touched-table': 'Beim ersten Auslegen zählen nur eigene Steine. Der Tisch bleibt unverändert.',
  'meld-too-low': 'Beim ersten Auslegen brauchst du mindestens 30 Punkte.',
  'not-your-turn': 'Du bist gerade nicht am Zug.',
  'game-over': 'Die Partie ist schon zu Ende.',
};

export const closeReasons: Record<CloseReason, string> = {
  version: 'Deine App-Version passt nicht zu der des Gastgebers. Bitte neu laden.',
  full: 'Die Runde ist schon voll.',
  removed: 'Der Gastgeber hat dich aus dem Spiel genommen.',
  ended: 'Der Gastgeber hat den Spielabend beendet.',
  replaced: 'Das Spiel ist in einem anderen Fenster geöffnet.',
};

export const problems: Record<ConnectProblem, { title: string; hint: string }> = {
  'host-unavailable': {
    title: 'Warte auf den Gastgeber',
    hint: 'Das Spiel ist bei ihm gerade nicht geöffnet. Sobald er da ist, geht es von selbst weiter.',
  },
  'broker-down': {
    title: 'Keine Verbindung ins Internet',
    hint: 'Entweder bist du offline oder der Vermittlungsdienst ist gestört. Die App versucht es weiter.',
  },
  blocked: {
    title: 'Der Gastgeber antwortet nicht',
    hint: 'Vielleicht hat er die App gerade nicht offen. Bleibt es dabei, blockiert ein Netz die Verbindung: Wechselt zwischen WLAN und Mobilfunk. Die App versucht es weiter.',
  },
};

export const texts = {
  yourName: 'Dein Name',
  tagline: 'Gruppen und Reihen legen, zu zweit bis zu viert.',
  email: (n: number) => `E-Mail ${n}`,
  emailHint: 'E-Mail-Adressen sind freiwillig, gehen nur an dein Mailprogramm und werden nicht gespeichert. Per SMS oder WhatsApp lädst du im nächsten Schritt ein.',
  runs: 'Zahlenfolgen',
  runRules: { same: 'gleiche Farbe', mixed: 'Farben gemischt erlaubt' },
  invalidEmail: (list: string[]) =>
    list.length === 1 ? `Diese Adresse stimmt nicht: ${list[0]}` : `Diese Adressen stimmen nicht: ${list.join(', ')}`,
  turnTime: 'Zugzeit',
  turnTimes: { 60: '1 Minute', 120: '2 Minuten', none: 'ohne Limit' },
  openGame: 'Spiel eröffnen',
  badLink: 'Dieser Einladungslink ist unvollständig. Öffne ihn noch einmal direkt aus der Einladung.',
  newVersion: 'Es gibt eine neue Version.',
  reload: 'Neu laden',
  savedGame: 'Du hast ein angefangenes Spiel.',
  resume: 'Weiterspielen',
  discard: 'Verwerfen',
  discardQuestion: 'Angefangenes Spiel wirklich verwerfen?',
  joinTitle: 'Du bist eingeladen',
  join: 'Mitspielen',
  connecting: 'Verbinde …',
  waitSeatTitle: 'Die Partie läuft schon',
  waitSeatHint: 'Der Gastgeber kann dir deinen Platz zurückgeben. Sonst spielst du ab der nächsten Partie mit, wenn ein Platz frei ist.',
  lobbyTitle: 'Warteraum',
  waitForStart: 'Der Gastgeber startet, sobald alle da sind.',
  inviteLink: 'Einladungslink',
  inviteBy: 'Einladen per',
  byMail: 'E-Mail',
  bySms: 'SMS',
  byWhatsapp: 'WhatsApp',
  copyLink: 'Link kopieren',
  copied: 'Kopiert',
  keepOpen: 'Lass die App geöffnet, solange ihr spielt.',
  roomOffline: 'Noch nicht erreichbar: Die App versucht weiter, die Verbindung ins Internet aufzubauen.',
  removePlayer: (name: string) => `${name} entfernen`,
  start: 'Spiel starten',
  host: 'Gastgeber',
  you: 'du',
  away: 'getrennt',
  yourTurn: 'Du bist dran',
  theirTurn: (name: string) => `${name} ist dran`,
  pool: (n: number) => `Vorrat ${n}`,
  sortNumbers: 'Zahlen',
  sortColors: 'Farben',
  reset: 'Zurücksetzen',
  draw: 'Ziehen',
  pass: 'Passen',
  endTurn: 'Zug beenden',
  scrollUp: 'Tisch nach oben',
  scrollDown: 'Tisch nach unten',
  overwriteQuestion: 'Du hast ein angefangenes Spiel. Durch ein neues verwerfen?',
  emptyTable: 'Zieh Steine von deinem Brett hierher.',
  firstMeld: 'Erstes Auslegen: mindestens 30 Punkte aus eigenen Steinen.',
  rotate: 'Bitte dreh dein Handy quer.',
  missing: (names: string[]) =>
    names.length === 1 ? `${names[0]} ist gerade nicht verbunden` : `${names.join(' und ')} sind gerade nicht verbunden`,
  missingHint: 'Die Partie pausiert. Über denselben Einladungslink geht es am alten Platz weiter.',
  assign: (guest: string, seat: string) => `${guest} bekommt den Platz von ${seat}`,
  without: (name: string) => `Ohne ${name} weiterspielen`,
  withoutQuestion: (name: string) => `Wirklich ohne ${name} weiterspielen? Die Steine sind dann aus dem Spiel.`,
  endEvening: 'Beenden',
  endQuestion: 'Spielabend für alle beenden? Die laufende Partie geht verloren.',
  reconnecting: 'Verbindung unterbrochen',
  reconnectingHint: 'Die App verbindet dich von selbst wieder.',
  wins: (names: string[]) => (names.length === 1 ? `${names[0]} gewinnt` : `${names.join(' und ')} gewinnen`),
  aborted: 'Partie abgebrochen',
  resultReasons: {
    'rack-empty': 'Alle Steine ausgelegt.',
    blocked: 'Der Vorrat ist leer und niemand legt mehr aus.',
    aborted: 'Es sind zu wenige Spieler übrig.',
  },
  columns: { player: 'Spieler', points: 'Diese Partie', total: 'Gesamt' },
  joinsNext: 'spielt ab der nächsten Partie mit',
  nextGame: 'Nächste Partie',
  waitForNext: 'Der Gastgeber startet die nächste Partie.',
  toStart: 'Zum Startbildschirm',
  mailSubject: (host: string) => `${host} lädt dich zu ${APP_NAME} ein`,
  shortInvite: (host: string, link: string) => `${host} lädt dich zu ${APP_NAME} ein. Öffne den Link und gib deinen Namen ein: ${link}`,
  mailBody: (host: string, link: string) =>
    `Hallo,\r\n\r\n${host} möchte mit dir ${APP_NAME} spielen. Öffne diesen Link auf dem Handy oder am PC:\r\n\r\n${link}\r\n\r\nDu brauchst kein Konto. Gib einfach deinen Namen ein.\r\n`,
};
