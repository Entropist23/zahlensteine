import { expect, test } from '@playwright/test';
import { device, hostGame, joinGame } from './helpers';

test('drei Geräte treffen sich im Warteraum', async ({ browser }) => {
  const [anna, ben, cem] = await Promise.all([device(browser), device(browser), device(browser)]);
  const link = await hostGame(anna, 'Anna');
  expect(link).toMatch(/#zs-[0-9a-f]{32}$/);
  await expect(anna.getByRole('button', { name: 'Spiel starten' })).toBeDisabled();
  await joinGame(ben, link, 'Ben');
  await joinGame(cem, link, 'Cem');
  for (const page of [anna, ben, cem]) {
    await expect(page.getByRole('listitem')).toHaveText([/Anna/, /Ben/, /Cem/]);
  }
  await expect(anna.getByRole('button', { name: 'Spiel starten' })).toBeEnabled();
  await anna.getByRole('button', { name: 'Ben entfernen' }).click();
  await expect(ben.getByText('Der Gastgeber hat dich aus dem Spiel genommen.')).toBeVisible();
  await expect(cem.getByRole('listitem')).toHaveCount(2);
});

test('Einladung füllt das Mailprogramm aus und speichert keine Adressen', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Dein Name').fill('Jörg');
  await page.getByLabel('E-Mail 1').fill('kaputt');
  await page.getByRole('button', { name: 'Spiel eröffnen' }).click();
  await expect(page.getByText('Diese Adresse stimmt nicht: kaputt')).toBeVisible();
  await page.getByLabel('E-Mail 1').fill('ben@example.test');
  await page.getByRole('button', { name: 'Spiel eröffnen' }).click();
  const href = await page.getByRole('link', { name: 'E-Mail' }).getAttribute('href');
  expect(href).toMatch(/^mailto:ben@example\.test\?subject=/);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('example.test');
});

test('ungültiger Link führt zum Start mit Hinweis', async ({ page }) => {
  await page.goto('/#quatsch');
  await expect(page.getByText('Dieser Einladungslink ist unvollständig.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Spiel eröffnen' })).toBeVisible();
});

test('Raum noch nicht offen', async ({ page }) => {
  await page.goto('/#zs-' + '0'.repeat(32));
  await expect(page.getByText('Warte auf den Gastgeber')).toBeVisible();
});

test('eigener Link führt den Gastgeber in seinen Raum zurück', async ({ page }) => {
  const link = await hostGame(page, 'Anna');
  await page.goto('about:blank');
  await page.goto(link);
  await expect(page.getByLabel('Einladungslink')).toHaveValue(link);
  await expect(page.getByRole('listitem')).toHaveText([/Anna/]);
});

test('Einladung per SMS und WhatsApp lässt den Warteraum offen', async ({ browser }) => {
  const phone = await (await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } })).newPage();
  const link = await hostGame(phone, 'Jörg');
  const text = async (name: string) => decodeURIComponent((await phone.getByRole('link', { name }).getAttribute('href'))!.split('=')[1]!);
  for (const name of ['SMS', 'WhatsApp']) expect(await text(name)).toContain(link);
  await expect(phone.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
  await phone.screenshot({ path: 'test-results/warteraum-handy.png' });
  const pc = await device(browser);
  await hostGame(pc, 'Anna');
  await expect(pc.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  await expect(pc.getByRole('link', { name: 'SMS' })).toBeHidden();
});

test('meldet der Browser eine Verbindung doppelt als offen, bekommt der Gast nur einen Platz', async ({ browser }) => {
  const [anna, ben] = await Promise.all([device(browser), device(browser)]);
  // Chromium löst das Ereignis gelegentlich zweimal aus, hier immer.
  await anna.addInitScript(() => {
    const own = Object.getOwnPropertyDescriptor(RTCDataChannel.prototype, 'onopen')!;
    Object.defineProperty(RTCDataChannel.prototype, 'onopen', {
      configurable: true,
      get: own.get,
      set(this: RTCDataChannel, handler: ((e: Event) => void) | null) {
        own.set!.call(this, handler && ((e: Event) => [1, 2].forEach(() => handler.call(this, e))));
      },
    });
  });
  const link = await hostGame(anna, 'Anna');
  await joinGame(ben, link, 'Ben');
  for (const page of [anna, ben]) await expect(page.getByRole('listitem')).toHaveText([/Anna/, /Ben/]);
});
