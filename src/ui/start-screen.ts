import type { TurnSeconds } from '../host/save';
import { button, field, h } from './dom';
import { parseEmails } from './invite';
import { APP_NAME, texts } from './texts';
import { tileConfigButton } from './tile-config';

export interface StartChoice {
  hostName: string;
  emails: string[];
  turnSeconds: TurnSeconds;
  mixedRuns: boolean;
}

export function startScreen(o: {
  hasSave: () => boolean;
  badLink: boolean;
  /** Wird sichtbar, sobald eine neue Version bereitliegt. */
  updateNotice: HTMLElement;
  onResume: () => void;
  onDiscard: () => void;
  onOpen: (choice: StartChoice) => void;
}): HTMLElement {
  const name = h('input', { required: true, maxLength: 20 });
  const mails = [1, 2, 3].map(() => h('input', { type: 'text', inputMode: 'email', autocomplete: 'off' }));
  const { turnTimes } = texts;
  const time = h(
    'select', {},
    h('option', { value: '60' }, turnTimes[60]),
    h('option', { value: '120' }, turnTimes[120]),
    h('option', { value: 'none' }, turnTimes.none),
  );
  const runs = h('select', {}, h('option', { value: 'same' }, texts.runRules.same), h('option', { value: 'mixed' }, texts.runRules.mixed));
  const error = h('p', { className: 'error', role: 'alert' });

  const submit = (event: Event) => {
    event.preventDefault();
    const { ok, invalid } = parseEmails(mails.map((m) => m.value));
    error.textContent = invalid.length ? texts.invalidEmail(invalid) : '';
    if (invalid.length || !name.value.trim()) return;
    if (o.hasSave() && !confirm(texts.overwriteQuestion)) return;
    const turnSeconds = time.value === 'none' ? null : (Number(time.value) as TurnSeconds);
    o.onOpen({ hostName: name.value, emails: ok, turnSeconds, mixedRuns: runs.value === 'mixed' });
  };

  const discard = () => {
    if (confirm(texts.discardQuestion)) o.onDiscard();
  };
  const saved = o.hasSave() && h(
    'section', { className: 'notice' },
    h('p', {}, texts.savedGame),
    h('div', { className: 'row' }, button(texts.resume, o.onResume, 'primary'), button(texts.discard, discard)),
  );

  return h(
    'main', { className: 'page' },
    h('header', {}, h('h1', {}, APP_NAME), h('p', {}, texts.tagline)),
    o.badLink && h('p', { className: 'error', role: 'alert' }, texts.badLink),
    o.updateNotice,
    saved,
    h(
      'form', { className: 'card', onsubmit: submit },
      h('div', { className: 'columns' }, field(texts.yourName, name), field(texts.turnTime, time), field(texts.runs, runs)),
      h('div', { className: 'columns' }, ...mails.map((m, i) => field(texts.email(i + 1), m))),
      h('p', { className: 'hint' }, texts.emailHint),
      error,
      h('button', { type: 'submit', className: 'primary' }, texts.openGame),
    ),
    h('div', { className: 'row' }, tileConfigButton()),
  );
}
