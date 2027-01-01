import { registerSW } from 'virtual:pwa-register';
import { GuestSession, type SessionState } from '../client/guest-session';
import { HostRoom, type AdminState } from '../host/host-room';
import { SAVE_KEY, loadSave } from '../host/save';
import { PeerGuestTransport, PeerHostTransport } from '../net/peer-transport';
import { boardScreen } from './board-screen';
import { button, field, h, type Screen } from './dom';
import { inviteLink, newRoomId, roomIdFromHash } from './invite';
import { lobbyScreen, type HostTools } from './lobby-screen';
import { interruption } from './overlays';
import { randomHex, secureRandom } from './random';
import { resultScreen } from './result-screen';
import { initTheme } from './tile-theme';
import { startScreen, type StartChoice } from './start-screen';
import { closeReasons, problems, texts } from './texts';
import { keepAwake } from './wake-lock';

const REOPEN_MS = 5_000;
const baseUrl = () => location.href.split('#')[0]!;

export function startApp(root: HTMLElement): void {
  new App(root).start();
}

class App {
  private shownKey = '';
  private shown: Screen<SessionState> | null = null;
  private readonly updateNotice = h('section', { className: 'notice', hidden: true });
  private overlay: Screen<SessionState> | null = null;
  private last: SessionState | null = null;

  constructor(private readonly root: HTMLElement) {}

  start(): void {
    initTheme(localStorage, () => this.refresh());
    const update = registerSW({ onNeedRefresh: () => (this.updateNotice.hidden = false) });
    this.updateNotice.append(
      h('p', {}, texts.newVersion),
      h('div', { className: 'row' }, button(texts.reload, () => void update(true), 'primary')),
    );
    addEventListener('hashchange', () => location.reload());
    const roomId = roomIdFromHash(location.hash);
    const save = loadSave(localStorage);
    if (roomId && save?.roomId === roomId) this.resume();
    else if (roomId) this.joinRoom(roomId);
    else this.showStart(location.hash.length > 1);
  }

  private showStart(badLink = false): void {
    this.root.replaceChildren(
      startScreen({
        hasSave: () => loadSave(localStorage) !== null,
        badLink,
        updateNotice: this.updateNotice,
        onResume: () => this.resume(),
        onDiscard: () => {
          localStorage.removeItem(SAVE_KEY);
          this.showStart();
        },
        onOpen: (choice) => this.openRoom(choice),
      }),
    );
  }

  // --- Gastgeber ---

  private deps() {
    return { transport: new PeerHostTransport(), store: localStorage, rng: secureRandom, randomId: () => randomHex(16) };
  }

  private openRoom({ hostName, emails, turnSeconds, mixedRuns }: StartChoice): void {
    const deps = this.deps();
    this.host(new HostRoom({ ...deps, roomId: newRoomId(), hostName, turnSeconds, mixedRuns }), deps.transport, emails);
  }

  private resume(): void {
    const deps = this.deps();
    const room = HostRoom.restore(deps);
    if (room) this.host(room, deps.transport, []);
    else this.showStart();
  }

  private host(room: HostRoom, transport: PeerHostTransport, emails: string[]): void {
    addEventListener('storage', () => room.checkOwner());
    let online = false;
    let admin: AdminState = { waiting: [], freeSeats: [] };
    const opened = () => {
      online = true;
      this.refresh();
    };
    const reopen = () => setTimeout(() => transport.open(room.roomId).then(opened, reopen), REOPEN_MS);
    room.open().then(opened, reopen);

    const tools: HostTools = {
      link: inviteLink(baseUrl(), room.roomId),
      emails,
      online: () => online,
      start: () => room.startGame(),
      remove: (id) => room.removePlayer(id),
      admin: () => admin,
      assign: (requestId, playerId) => room.assignSeat(requestId, playerId),
      end: () => {
        if (confirm(texts.endQuestion)) room.endEvening();
      },
    };
    room.onAdmin((next) => {
      admin = next;
      this.refresh();
    });
    this.run(new GuestSession({ transport: room.localTransport(), store: localStorage, roomId: room.roomId, seat: room.hostSeat }), tools);
  }

  // --- Gast ---

  private joinRoom(roomId: string): void {
    this.run(new GuestSession({ transport: new PeerGuestTransport(), store: localStorage, roomId }), null);
  }

  // --- Anzeige ---

  private run(session: GuestSession, host: HostTools | null): void {
    const overlay = interruption(host);
    this.overlay = overlay;
    session.onChange((state) => {
      this.last = state;
      const [key, create] = this.screenFor(state, session, host);
      if (key !== this.shownKey || !this.shown) {
        this.shownKey = key;
        this.shown = create();
        this.root.replaceChildren(this.shown.el, overlay.el);
      }
      this.shown.update(state);
      overlay.update(state);
      keepAwake(state.status !== 'closed' && state.view !== null);
    });
    session.start();
  }

  private refresh(): void {
    if (!this.last) return;
    this.shown?.update(this.last);
    this.overlay?.update(this.last);
  }

  private screenFor(state: SessionState, session: GuestSession, host: HostTools | null): [string, () => Screen<SessionState>] {
    if (state.status === 'closed') return ['closed', () => closedScreen(this.updateNotice)];
    if (state.status === 'need-name') return ['name', () => nameScreen((name) => session.join(name))];
    if (state.status === 'wait-seat') return ['seat', () => messageScreen(() => [texts.waitSeatTitle, texts.waitSeatHint])];
    if (!state.view) return ['connecting', () => messageScreen(connectionText)];
    if (state.view.phase === 'finished') return ['result', () => onView(resultScreen(host))];
    if (state.view.phase === 'playing') return ['board', () => boardScreen(session, host && host.end)];
    return ['lobby', () => onView(lobbyScreen(host))];
  }
}

function onView(screen: Screen<NonNullable<SessionState['view']>>): Screen<SessionState> {
  return { el: screen.el, update: (state) => state.view && screen.update(state.view) };
}

function connectionText({ problem }: SessionState): [string, string] {
  return problem ? [problems[problem].title, problems[problem].hint] : [texts.connecting, ''];
}

function messageScreen(content: (s: SessionState) => [string, string]): Screen<SessionState> {
  const title = h('h1');
  const hint = h('p');
  return {
    el: h('main', { className: 'page center', role: 'status' }, title, hint),
    update(state) {
      [title.textContent, hint.textContent] = content(state);
    },
  };
}

/** Passt die Version nicht, lässt sich die neue hier gleich laden. */
function closedScreen(updateNotice: HTMLElement): Screen<SessionState> {
  const reason = h('h1');
  const toStart = () => {
    history.replaceState(null, '', baseUrl());
    location.reload();
  };
  const back = button(texts.toStart, toStart, 'primary');
  return {
    el: h('main', { className: 'page center' }, reason, updateNotice, back),
    update(state) {
      reason.textContent = state.closeReason ? closeReasons[state.closeReason] : '';
    },
  };
}

function nameScreen(onJoin: (name: string) => void): Screen<SessionState> {
  const name = h('input', { required: true, maxLength: 20 });
  const submit = (event: Event) => {
    event.preventDefault();
    if (name.value.trim()) onJoin(name.value);
  };
  const el = h(
    'main', { className: 'page' },
    h('header', {}, h('h1', {}, texts.joinTitle)),
    h('form', { className: 'card', onsubmit: submit }, field(texts.yourName, name), h('button', { type: 'submit', className: 'primary' }, texts.join)),
  );
  return { el, update: () => {} };
}
