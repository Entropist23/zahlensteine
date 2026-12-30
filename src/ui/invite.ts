import { randomHex } from './random';
import { texts } from './texts';

export function newRoomId(): string {
  return `zs-${randomHex(16)}`;
}

export function inviteLink(base: string, roomId: string): string {
  return `${base}#${roomId}`;
}

/** Verzeiht Zeichen, die Mailprogramme an den Link hängen. */
export function roomIdFromHash(hash: string): string | null {
  return /^#(zs-[0-9a-f]{32})(?![0-9a-f])/.exec(hash)?.[1] ?? null;
}

export function mailtoLink(o: { to: string[]; hostName: string; link: string }): string {
  const to = o.to.map((address) => encodeURIComponent(address).replace('%40', '@')).join(',');
  const subject = encodeURIComponent(texts.mailSubject(o.hostName));
  return `mailto:${to}?subject=${subject}&body=${encodeURIComponent(texts.mailBody(o.hostName, o.link))}`;
}

export function smsLink(o: { hostName: string; link: string }): string {
  return `sms:?body=${encodeURIComponent(texts.shortInvite(o.hostName, o.link))}`;
}

export function whatsappLink(o: { hostName: string; link: string }): string {
  return `https://wa.me/?text=${encodeURIComponent(texts.shortInvite(o.hostName, o.link))}`;
}

export function parseEmails(fields: string[]): { ok: string[]; invalid: string[] } {
  const entries = fields.map((f) => f.trim()).filter(Boolean);
  const valid = (address: string) => /^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(address);
  return { ok: entries.filter(valid), invalid: entries.filter((e) => !valid(e)) };
}
