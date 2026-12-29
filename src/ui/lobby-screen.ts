import type { AdminState } from '../host/host-room';
import type { PlayerView } from '../net/protocol';
import { button, field, h, type Screen } from './dom';
import { mailtoLink } from './invite';
import { texts } from './texts';

export interface HostTools {
  link: string;
  emails: string[];
  online: () => boolean;
  start: () => void;
  remove: (playerId: string) => void;
  admin: () => AdminState;
  assign: (requestId: string, playerId: string) => void;
  end: () => void;
}

export function copyButton(link: string, before: () => void = () => {}): HTMLButtonElement {
  const el = button(texts.copyLink, () => {
    before();
    const done = () => {
      el.textContent = texts.copied;
      setTimeout(() => (el.textContent = texts.copyLink), 2_000);
    };
    navigator.clipboard?.writeText(link).then(done, () => {});
  });
  return el;
}

export function lobbyScreen(host: HostTools | null): Screen<PlayerView> {
  const list = h('ul', { className: 'players' });
  const start = button(texts.start, () => host?.start(), 'primary');
  const mail = h('a', { className: 'button primary' }, texts.openMail);
  const offline = h('p', { className: 'error', role: 'status' }, texts.roomOffline);
  const link = h('input', { readOnly: true, value: host?.link ?? '', onfocus: () => link.select() });
  // Ohne Erlaubnis zum Kopieren bleibt der Link markiert und lässt sich von Hand kopieren.
  const copy = copyButton(link.value, () => link.select());

  const el = h(
    'main', { className: 'page' },
    h('header', {}, h('h1', {}, texts.lobbyTitle), h('p', {}, host ? texts.keepOpen : texts.waitForStart)),
    host && h('section', { className: 'card' }, offline, h('div', { className: 'row' }, mail, copy), field(texts.inviteLink, link)),
    h('section', { className: 'card' }, list, host && start),
  );

  return {
    el,
    update(view) {
      const me = view.players.find((p) => p.id === view.you);
      if (host) mail.href = mailtoLink({ to: host.emails, hostName: me?.name ?? '', link: host.link });
      offline.hidden = host?.online() ?? true;
      start.disabled = view.players.length < 2;
      list.replaceChildren(
        ...view.players.map((p) =>
          h(
            'li', {},
            h('span', { className: 'name' }, p.name),
            p.id === view.hostId && h('span', { className: 'tag' }, texts.host),
            p.id === view.you && h('span', { className: 'tag' }, texts.you),
            !p.connected && h('span', { className: 'tag warn' }, texts.away),
            host && p.id !== view.you && button(texts.removePlayer(p.name), () => host.remove(p.id), 'small'),
          ),
        ),
      );
    },
  };
}
