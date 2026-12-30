import { expect, test, type Page } from '@playwright/test';
import { byTurn, device, joinGame, rackTiles, startGame, tableTiles } from './helpers';

/** Zeichnet die App gerade neu, gibt es das gemessene Element kurz nicht mehr. Dann noch einmal messen. */
async function box(page: Page, selector: string) {
  let found: { x: number; y: number; width: number; height: number } | null = null;
  await expect(async () => {
    found = await page.locator(selector).first().boundingBox({ timeout: 1_000 });
    expect(found).not.toBeNull();
  }).toPass({ timeout: 10_000 });
  return found!;
}

/** Setzt Steine des Gastgebers fest und lässt ihn beginnen. */
async function rig(anna: Page, rack: number[], runs: 'gleiche Farbe' | 'Farben gemischt erlaubt', browser: Parameters<typeof device>[0]): Promise<Page> {
  await anna.goto('/');
  await anna.getByLabel('Dein Name').fill('Anna');
  await anna.getByLabel('Zugzeit').selectOption({ label: 'ohne Limit' });
  await anna.getByLabel('Zahlenfolgen').selectOption({ label: runs });
  await anna.getByRole('button', { name: 'Spiel eröffnen' }).click();
  const link = await anna.getByLabel('Einladungslink').inputValue();
  const ben = await device(browser);
  await joinGame(ben, link, 'Ben');
  await expect(ben.getByText(`Zahlenfolgen: ${runs}`)).toBeVisible();
  await anna.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(rackTiles(anna)).toHaveCount(14);
  await anna.goto('/');
  await expect(anna.getByRole('button', { name: 'Weiterspielen' })).toBeVisible();
  await anna.evaluate((mine) => {
    const save = JSON.parse(localStorage.getItem('zahlensteine.host')!);
    const rest = Array.from({ length: 106 }, (_, i) => i).filter((id) => !mine.includes(id));
    const [host, guest] = save.game.players;
    Object.assign(save.game, { table: [], currentId: host.id });
    host.rack = mine;
    guest.rack = rest.splice(0, 14);
    save.game.pool = rest;
    localStorage.setItem('zahlensteine.host', JSON.stringify(save));
  }, rack);
  await anna.getByRole('button', { name: 'Weiterspielen' }).click();
  // Erst wenn Ben wieder verbunden ist, darf Anna ziehen.
  await expect(anna.getByRole('button', { name: 'Ziehen' })).toBeEnabled({ timeout: 30_000 });
  return ben;
}

async function drag(page: Page, tile: number, to: { x: number; y: number }): Promise<void> {
  const from = await box(page, `.rack [data-tile="${tile}"]`);
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

// Schwarz 9, Orange 10, Blau 11 und Rot 12 sind zusammen 42 Punkte, dazu ein Rest.
const run = [16, 44, 72, 100];
const rest = [0, 2];

async function layRun(anna: Page): Promise<void> {
  const table = await box(anna, '.table');
  await drag(anna, run[0]!, { x: table.x + 200, y: table.y + 200 });
  for (const [i, tile] of run.slice(1).entries()) {
    const set = await box(anna, '.set');
    await drag(anna, tile, { x: set.x + set.width - 4, y: set.y + set.height / 2 });
    await expect(tableTiles(anna)).toHaveCount(i + 2);
  }
  await anna.getByRole('button', { name: 'Zug beenden' }).click();
}

test('gemischte Folge gilt, wenn sie beim Eröffnen erlaubt wurde', async ({ browser }) => {
  const anna = await device(browser);
  const ben = await rig(anna, [...run, ...rest], 'Farben gemischt erlaubt', browser);
  await layRun(anna);
  await expect(ben.getByText('Du bist dran')).toBeVisible();
  await expect(tableTiles(ben)).toHaveCount(4);
  await expect(ben.locator('.set.invalid')).toHaveCount(0);
  await ben.screenshot({ path: 'test-results/gemischt.png' });
});

test('gemischte Folge gilt nach Originalregel nicht', async ({ browser }) => {
  const anna = await device(browser);
  await rig(anna, [...run, ...rest], 'gleiche Farbe', browser);
  await layRun(anna);
  await expect(anna.getByText('Eine Kombination ist noch nicht gültig.')).toBeVisible();
});

test('Stapel und Knöpfe stehen rechts vom Tisch, auch mit vielen Steinen', async ({ browser }) => {
  const anna = await device(browser);
  await rig(anna, Array.from({ length: 45 }, (_, i) => i * 2), 'gleiche Farbe', browser);
  await expect(rackTiles(anna)).toHaveCount(45);
  for (const [width, height] of [[667, 375], [740, 310], [844, 390], [1280, 760]] as const) {
    await anna.setViewportSize({ width, height });
    // Nach der Größenänderung ordnet die App den Stapel im nächsten Bild neu.
    await expect(async () => {
      const [table, rack, bar] = [await box(anna, '.table'), await box(anna, '.rack'), await box(anna, '.bar')];
      expect(table.x + table.width).toBeLessThanOrEqual(rack.x + 0.5);
      expect(rack.x + rack.width).toBeLessThanOrEqual(bar.x + 0.5);
      expect(bar.x + bar.width).toBeCloseTo(width, 0);
      expect(table.width).toBeGreaterThan(200);
    }).toPass({ timeout: 3_000 });
    await expect(rackTiles(anna).last()).toBeInViewport({ ratio: 1 });
    for (const name of ['Zahlen', 'Farben', 'Zurücksetzen', 'Ziehen', 'Zug beenden']) {
      await expect(anna.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
    }
    await anna.screenshot({ path: `test-results/viele-${width}.png` });
  }
});

test('Desktop-Ansicht', async ({ browser }) => {
  const { pages } = await startGame(browser, ['Anna', 'Ben']);
  const { active } = await byTurn(pages);
  await active.setViewportSize({ width: 1280, height: 760 });
  await active.getByRole('button', { name: 'Farben' }).click();
  await expect(rackTiles(active).last()).toBeInViewport({ ratio: 1 });
  await active.screenshot({ path: 'test-results/pc.png' });
});
