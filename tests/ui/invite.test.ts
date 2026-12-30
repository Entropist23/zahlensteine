import { expect, test } from 'vitest';
import { problems } from '../../src/ui/texts';
import { inviteLink, mailtoLink, newRoomId, parseEmails, roomIdFromHash, smsLink, whatsappLink } from '../../src/ui/invite';

const id = 'zs-' + 'a'.repeat(32);

test('Raumkennungen sind lang und verschieden', () => {
  expect(newRoomId()).toMatch(/^zs-[0-9a-f]{32}$/);
  expect(newRoomId()).not.toBe(newRoomId());
});
test('Link hin und zurück', () => {
  expect(inviteLink('https://x.test/spiel/', id)).toBe(`https://x.test/spiel/#${id}`);
  for (const h of [`#${id}`, `#${id}.`, `#${id}%20`, `#${id}>`]) expect(roomIdFromHash(h)).toBe(id);
  expect(roomIdFromHash('#foo')).toBeNull();
  expect(roomIdFromHash('')).toBeNull();
});
test('Mail mit Umlauten und Sonderzeichen', () => {
  const m = mailtoLink({ to: ['a@x.test', 'b@x.test'], hostName: 'Jörg & Co', link: `https://x.test/#${id}` });
  expect(m.startsWith('mailto:a@x.test,b@x.test?subject=')).toBe(true);
  expect(m).not.toContain('+');
  expect(decodeURIComponent(m.split('&body=')[1]!)).toContain(`https://x.test/#${id}`);
  expect(decodeURIComponent(m)).toContain('Jörg & Co');
});
test('Adressen', () => {
  expect(parseEmails([' a@x.test ', '', 'kaputt'])).toEqual({ ok: ['a@x.test'], invalid: ['kaputt'] });
  expect(parseEmails(['a@x.test?cc=b@x.test']).ok).toEqual([]);
});
test('ohne Verbindung wird zuerst der Gastgeber als Ursache genannt', () => {
  const { title, hint } = problems.blocked;
  expect(title).toContain('Gastgeber');
  expect(hint.indexOf('App')).toBeLessThan(hint.indexOf('WLAN'));
});
test('SMS und WhatsApp enthalten Namen und vollständigen Link', () => {
  const o = { hostName: 'Jörg & Co', link: `https://x.test/#${id}` };
  expect(smsLink(o).startsWith('sms:?body=')).toBe(true);
  expect(whatsappLink(o).startsWith('https://wa.me/?text=')).toBe(true);
  for (const url of [smsLink(o), whatsappLink(o)]) {
    // Ein nacktes # oder & würde den Text abschneiden.
    expect(url).not.toMatch(/[#&+]/);
    const text = decodeURIComponent(url.split('=')[1]!);
    expect(text).toContain('Jörg & Co');
    expect(text.endsWith(o.link)).toBe(true);
  }
});
