import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test('Manifest passt zur Installation', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = await (await request.get(new URL(href!, page.url()).href)).json();
  expect(manifest).toMatchObject({ name: 'Zahlensteine', lang: 'de', display: 'standalone', orientation: 'landscape', start_url: './', scope: './' });
  for (const icon of manifest.icons) {
    expect(icon.src).not.toMatch(/^(\/|http)/);
    expect((await request.get(`/${icon.src}`)).headers()['content-type']).toBe('image/png');
  }
});

test('startet offline und fragt keine fremden Server', async ({ page, context }) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== 'localhost') foreign.push(r.url());
  });
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Spiel eröffnen' })).toBeVisible();
  expect(foreign).toEqual([]);
});

test('geschützter Name kommt nicht vor', () => {
  const files = readdirSync('dist-e2e', { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
  expect(files.length).toBeGreaterThan(3);
  for (const f of files) expect(readFileSync(join(f.parentPath, f.name), 'latin1')).not.toMatch(/rummikub|rummy/i);
});
