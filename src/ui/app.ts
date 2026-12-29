import { GuestSession, type SessionState } from '../client/guest-session';
import { HostRoom } from '../host/host-room';
import { SAVE_KEY, loadSave } from '../host/save';
import { PeerGuestTransport, PeerHostTransport } from '../net/peer-transport';
import { boardScreen } from './board-screen';
import { button, field, h, type Screen } from './dom';
import { inviteLink, newRoomId, roomIdFromHash } from './invite';
import { lobbyScreen, type HostTools } from './lobby-screen';
import { randomHex, secureRandom } from './random';
import { startScreen, type StartChoice } from './start-screen';
import { closeReasons, problems, texts } from './texts';

const REOPEN_MS = 5_000;
const baseUrl = () => location.href.split('#')[0]!;

export function startApp(root: HTMLElement): void {
  new App(root).start();
}

class App {
  private shownKey = '';
  private shown: Screen<SessionState> | null = null;
  private last: SessionState | null = null;

  constructor(private readonly root: HTMLElement) {}

  start(): void {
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
        hasSave: loadSave(localStorage) !== null,
        badLink,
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

  private openRoom({ hostName, emails, turnSeconds }: StartChoice): void {
    const deps = this.deps();
    this.host(new HostRoom({ ...deps, roomId: newRoomId(), hostName, turnSeconds }), deps.transport, emails);
  }

  private resume(): void {
    const deps = this.deps();
    const room = HostRoom.restore(deps);
    if (room) this.host(room, deps.transport, []);
    else this.showStart();
  }

  private host(room: HostRoom, transport: PeerHostTransport, emails: string[]): void {
    let online = false;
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
    };
    this.run(new GuestSession({ transport: room.localTransport(), store: localStorage, roomId: room.roomId, seat: room.hostSeat }), tools);
  }

  // --- Gast ---

  private joinRoom(roomId: string): void {
    this.run(new GuestSession({ transport: new PeerGuestTransport(), store: localStorage, roomId }), null);
  }

  // --- Anzeige ---

  private run(session: GuestSession, host: HostTools | null): void {
    session.onChange((state) => {
      this.last = state;
      const [key, create] = this.screenFor(state, session, host);
      if (key !== this.shownKey || !this.shown) {
        this.shownKey = key;
        this.shown = create();
        this.root.replaceChildren(this.shown.el);
      }
      this.shown.update(state);
    });
    session.start();
  }

  private refresh(): void {
    if (this.last) this.shown?.update(this.last);
  }

  private screenFor(state: SessionState, session: GuestSession, host: HostTools | null): [string, () => Screen<SessionState>] {
    if (state.status === 'closed') return ['closed', closedScreen];
    if (state.status === 'need-name') return ['name', () => nameScreen((name) => session.join(name))];
    if (state.status === 'wait-seat') return ['seat', () => messageScreen(() => [texts.waitSeatTitle, texts.waitSeatHint])];
    if (!state.view) return ['connecting', () => messageScreen(connectionText)];
    if (state.view.phase !== 'lobby') return ['board', () => boardScreen(session)];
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

function closedScreen(): Screen<SessionState> {
  const reason = h('h1');
  const toStart = () => {
    history.replaceState(null, '', baseUrl());
    location.reload();
  };
  const back = button(texts.toStart, toStart, 'primary');
  return {
    el: h('main', { className: 'page center' }, reason, back),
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
