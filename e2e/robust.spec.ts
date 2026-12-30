import { expect, test, type Page } from '@playwright/test';
import { byTurn, device, hostGame, joinGame, myTurn, rackTiles, startGame } from './helpers';

test('zweites Fenster des Gastgebers verliert keine Züge', async ({ browser }) => {
  const { pages: [anna, ben], link } = await startGame(browser, ['Anna', 'Ben']);
  const { active, others: [other] } = await byTurn([anna!, ben!]);
  for (const page of [active, other!, active, other!]) await page.getByRole('button', { name: 'Ziehen' }).click();
  await expect(rackTiles(anna!)).toHaveCount(16);
  const second = await anna!.context().newPage();
  await second.goto(link);
  await expect(rackTiles(second)).toHaveCount(16);
  await expect(anna!.getByText('Das Spiel ist in einem anderen Fenster geöffnet.')).toBeVisible();
  await expect(second.getByText('Ben ist gerade nicht verbunden')).toBeHidden({ timeout: 30_000 });
  await expect(rackTiles(ben!)).toHaveCount(16);
});

test('lange Namen verdrängen auf kleinen Handys keine Knöpfe', async ({ browser }) => {
  const names = ['Anna-Katharina Wxyzz', 'Maximilian-Friedrich', 'Wilhelmina Mommsenxx', 'Bartholomaeus Mmmmmm'];
  const { pages } = await startGame(browser, names, '1 Minute');
  await Promise.all(pages.map((p) => p.setViewportSize({ width: 667, height: 375 })));
  for (const page of pages) {
    await expect(rackTiles(page)).toHaveCount(14);
    for (const name of ['Zahlen', 'Farben', 'Zurücksetzen', 'Ziehen', 'Zug beenden']) {
      await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
    }
    for (const tile of await rackTiles(page).all()) await expect(tile).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.pool')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.seat b')).toHaveCount(4);
    for (const count of await page.locator('.seat b').all()) await expect(count).toBeInViewport({ ratio: 1 });
  }
  await expect(pages[0]!.getByRole('button', { name: 'Beenden', exact: true })).toBeInViewport({ ratio: 1 });
});

test('neues Spiel überschreibt ein angefangenes nur nach Rückfrage', async ({ page }) => {
  await hostGame(page, 'Anna');
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('zahlensteine.host')!).roomId as string);
  const before = await save();
  await page.reload();
  page.once('dialog', (d) => d.dismiss());
  await page.getByLabel('Dein Name').fill('Anna');
  await page.getByRole('button', { name: 'Spiel eröffnen' }).click();
  expect(await save()).toBe(before);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Spiel eröffnen' }).click();
  await expect(page.getByLabel('Einladungslink')).toBeVisible();
  expect(await save()).not.toBe(before);
});

/** Voller Tisch: 20 Vierergruppen, der Gastgeber ist am Zug. */
async function fullTable(anna: Page): Promise<void> {
  await anna.goto('/');
  await expect(anna.getByRole('button', { name: 'Weiterspielen' })).toBeVisible();
  await anna.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('zahlensteine.host')!);
    const group = (n: number, copy: number) => [0, 1, 2, 3].map((c) => c * 26 + n * 2 + copy);
    const table = Array.from({ length: 20 }, (_, i) => group(i % 13, i < 13 ? 0 : 1));
    const rest = Array.from({ length: 106 }, (_, i) => i).filter((id) => !table.flat().includes(id));
    save.game.table = table;
    save.game.players.forEach((p: { rack: number[]; hasMelded: boolean }) => Object.assign(p, { rack: rest.splice(0, 5), hasMelded: true }));
    save.game.pool = rest;
    save.game.currentId = save.game.players[0].id;
    save.draft = null;
    localStorage.setItem('zahlensteine.host', JSON.stringify(save));
  });
  await anna.getByRole('button', { name: 'Weiterspielen' }).click();
}

test('voller Tisch lässt sich mit dem Finger erreichen', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });
  const anna = await context.newPage();
  const ben = await device(browser);
  const link = await hostGame(anna, 'Anna');
  await joinGame(ben, link, 'Ben');
  await anna.getByRole('button', { name: 'Spiel starten' }).tap();
  await expect(rackTiles(anna)).toHaveCount(14);
  await fullTable(anna);
  await expect(anna.getByText('Ben ist gerade nicht verbunden')).toBeHidden({ timeout: 30_000 });
  await expect(myTurn(anna)).toBeVisible();

  await anna.screenshot({ path: 'test-results/tisch-voll.png' });
  const table = anna.locator('.table');
  const top = () => table.evaluate((el) => el.scrollTop);
  const cdp = await context.newCDPSession(anna);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });

  // Eigener Zug: Knöpfe
  await anna.getByRole('button', { name: 'Tisch nach unten' }).tap();
  await expect.poll(top).toBeGreaterThan(50);
  await anna.getByRole('button', { name: 'Tisch nach oben' }).tap();
  await expect.poll(top).toBe(0);

  // Eigener Zug: Stein am unteren Rand halten
  const tile = (await rackTiles(anna).first().boundingBox())!;
  const area = (await table.boundingBox())!;
  await touch('touchStart', { x: tile.x + 20, y: tile.y + 20 });
  await touch('touchMove', { x: tile.x + 20, y: tile.y - 10 });
  await touch('touchMove', { x: area.x + 200, y: area.y + area.height - 10 });
  await expect.poll(top).toBeGreaterThan(30);
  await touch('touchMove', { x: tile.x + 20, y: tile.y + 20 });
  await touch('touchEnd');
  await expect(rackTiles(anna)).toHaveCount(5);

  // Fremder Zug: über Steine wischen
  await anna.getByRole('button', { name: 'Ziehen' }).tap();
  await expect(myTurn(ben)).toBeVisible();
  await table.evaluate((el) => (el.scrollTop = 0));
  const onTable = (await anna.locator('.table .tile').nth(20).boundingBox())!;
  await touch('touchStart', { x: onTable.x + 20, y: onTable.y + 24 });
  for (let i = 1; i <= 6; i++) await touch('touchMove', { x: onTable.x + 20, y: onTable.y + 24 - i * 12 });
  await touch('touchEnd');
  await expect.poll(top).toBeGreaterThan(20);
});

test('Kameraaussparung verdeckt nichts', async ({ browser }) => {
  const { pages: [anna] } = await startGame(browser, ['Anna', 'Ben']);
  await expect(rackTiles(anna!)).toHaveCount(14);
  const cdp = await anna!.context().newCDPSession(anna!);
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { left: 48, right: 48 } } as never);
  const seat = (await anna!.locator('.seat').first().boundingBox())!;
  const end = (await anna!.getByRole('button', { name: 'Zug beenden' }).boundingBox())!;
  expect(seat.x).toBeGreaterThanOrEqual(48);
  expect(end.x + end.width).toBeLessThanOrEqual(844 - 48);
});
