import type { SessionState } from '../client/guest-session';
import { button, h, type Screen } from './dom';
import { copyButton, type HostTools } from './lobby-screen';
import { problems, texts } from './texts';

/** Hinweis über dem Spiel, wenn die eigene oder eine fremde Verbindung fehlt. */
export function interruption(host: HostTools | null): Screen<SessionState> {
  const title = h('h2');
  const hint = h('p');
  const actions = h('div', { className: 'row' });
  const el = h('div', { className: 'overlay', role: 'status', hidden: true }, h('div', { className: 'card' }, title, hint, actions));
  let shown = '';

  function hostActions(missing: { id: string; name: string }[]): HTMLElement[] {
    if (!host) return [];
    const { waiting, freeSeats } = host.admin();
    const assign = waiting.flatMap((w) =>
      freeSeats.map((s) => button(texts.assign(w.name, s.name), () => host.assign(w.requestId, s.playerId), 'primary')),
    );
    const without = missing.map((p) =>
      button(texts.without(p.name), () => {
        if (confirm(texts.withoutQuestion(p.name))) host.remove(p.id);
      }),
    );
    return [...assign, copyButton(host.link), ...without];
  }

  return {
    el,
    update(state) {
      const { view, status, problem } = state;
      const missing = view?.paused ? view.players.filter((p) => p.active && !p.connected) : [];
      const offline = status === 'reconnecting';
      el.hidden = !offline && missing.length === 0;
      // Nur bei Änderungen neu aufbauen, sonst verschwindet ein Knopf unter dem Finger.
      const key = JSON.stringify([offline, problem, missing.map((p) => p.id), host?.admin()]);
      if (el.hidden || key === shown) return;
      shown = key;
      title.textContent = !offline ? texts.missing(missing.map((p) => p.name)) : problem ? problems[problem].title : texts.reconnecting;
      hint.textContent = !offline ? texts.missingHint : problem ? problems[problem].hint : texts.reconnectingHint;
      actions.replaceChildren(...(offline ? [] : hostActions(missing)));
    },
  };
}
