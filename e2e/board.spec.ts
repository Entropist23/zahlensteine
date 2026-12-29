import { expect, test, type Page } from '@playwright/test';
import { byTurn, device, hostGame, joinGame, myTurn, rackTiles, startGame, tableTiles } from './helpers';

async function middle(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('auslegen, prüfen, zurücksetzen, ziehen', async ({ browser }) => {
  const { pages } = await startGame(browser, ['Anna', 'Ben']);
  const { active, others: [other] } = await byTurn(pages);
  await expect(rackTiles(active)).toHaveCount(14);

  const from = await middle(active, '.rack .tile');
  const to = await middle(active, '.table');
  await active.mouse.move(from.x, from.y);
  await active.mouse.down();
  await active.mouse.move(to.x, to.y, { steps: 5 });
  await active.mouse.up();
  await expect(rackTiles(active)).toHaveCount(13);
  await expect(tableTiles(other!)).toHaveCount(1);
  await expect(active.getByRole('button', { name: 'Ziehen' })).toBeDisabled();

  await active.getByRole('button', { name: 'Zug beenden' }).click();
  await expect(active.getByText('Eine Kombination ist noch nicht gültig.')).toBeVisible();

  await active.getByRole('button', { name: 'Zurücksetzen' }).click();
  await expect(tableTiles(active)).toHaveCount(0);
  await expect(tableTiles(other!)).toHaveCount(0);

  await active.getByRole('button', { name: 'Ziehen' }).click();
  await expect(rackTiles(active)).toHaveCount(15);
  await expect(myTurn(other!)).toBeVisible();
  await expect(active.getByRole('button', { name: 'Zug beenden' })).toBeDisabled();
});

test('am Handy: Finger, Platz und Drehhinweis', async ({ browser }) => {
  const phone = async () => (await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } })).newPage();
  const pages = [await phone(), await device(browser)];
  const link = await hostGame(pages[0]!, 'Anna');
  await joinGame(pages[1]!, link, 'Ben');
  await pages[0]!.getByRole('button', { name: 'Spiel starten' }).tap();
  const { active } = await byTurn(pages);
  if (active !== pages[0]) {
    await active.getByRole('button', { name: 'Ziehen' }).click();
    await expect(myTurn(pages[0]!)).toBeVisible();
  }
  const page = pages[0]!;

  for (const name of ['Zahlen', 'Farben', 'Zurücksetzen', 'Ziehen', 'Zug beenden']) {
    await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  }
  for (const tile of await rackTiles(page).all()) {
    await expect(tile).toBeInViewport({ ratio: 1 });
    const box = (await tile.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
  await page.screenshot({ path: 'test-results/tisch-handy.png' });

  const from = await middle(page, '.rack .tile');
  const to = await middle(page, '.table');
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await touch('touchStart', from);
  for (let i = 1; i <= 5; i++) await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 5, y: from.y + ((to.y - from.y) * i) / 5 });
  await touch('touchEnd');
  await expect(tableTiles(page)).toHaveCount(1);

  await expect(page.getByText('Bitte dreh dein Handy quer.')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText('Bitte dreh dein Handy quer.')).toBeVisible();
  await pages[1]!.setViewportSize({ width: 600, height: 900 });
  await expect(pages[1]!.getByText('Bitte dreh dein Handy quer.')).toBeHidden();
});

test('eigene Ordnung bleibt, während andere ziehen', async ({ browser }) => {
  const { pages } = await startGame(browser, ['Anna', 'Ben']);
  const { active, others: [other] } = await byTurn(pages);
  await other!.getByRole('button', { name: 'Farben' }).click();
  const order = () => rackTiles(other!).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.tile));
  const before = await order();
  await active.getByRole('button', { name: 'Ziehen' }).click();
  await expect(myTurn(other!)).toBeVisible();
  expect(await order()).toEqual(before);
});
