import { expect, test, type Page } from '@playwright/test';
import { byTurn, device, rackTiles, startGame } from './helpers';

const tiles = (page: Page) => rackTiles(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.tile).sort());

test('Gast lädt neu und spielt mit denselben Steinen weiter', async ({ browser }) => {
  const { pages: [anna, ben] } = await startGame(browser, ['Anna', 'Ben']);
  await expect(rackTiles(ben!)).toHaveCount(14);
  const before = await tiles(ben!);
  await ben!.goto('about:blank');
  await expect(anna!.getByText('Ben ist gerade nicht verbunden')).toBeVisible({ timeout: 25_000 });
  await ben!.goBack();
  await expect(rackTiles(ben!)).toHaveCount(14);
  expect(await tiles(ben!)).toEqual(before);
  await expect(anna!.getByText('Ben ist gerade nicht verbunden')).toBeHidden();
  const { active } = await byTurn([anna!, ben!]);
  await active.getByRole('button', { name: 'Ziehen' }).click();
  await expect(rackTiles(active)).toHaveCount(15);
});

test('Gastgeber lädt neu und setzt fort', async ({ browser }) => {
  const { pages: [anna, ben] } = await startGame(browser, ['Anna', 'Ben']);
  await expect(rackTiles(anna!)).toHaveCount(14);
  const before = [await tiles(anna!), await tiles(ben!)];
  await anna!.reload();
  await anna!.getByRole('button', { name: 'Weiterspielen' }).click();
  await expect(rackTiles(anna!)).toHaveCount(14);
  await expect(anna!.getByText('Ben ist gerade nicht verbunden')).toBeHidden({ timeout: 40_000 });
  await expect(rackTiles(ben!)).toHaveCount(14);
  expect([await tiles(anna!), await tiles(ben!)]).toEqual(before);
  const { active } = await byTurn([anna!, ben!]);
  await active.getByRole('button', { name: 'Ziehen' }).click();
  await expect(rackTiles(active)).toHaveCount(15);
});

test('Gast kommt mit neuem Browser zurück', async ({ browser }) => {
  const { pages: [anna, ben], link } = await startGame(browser, ['Anna', 'Ben']);
  await expect(rackTiles(ben!)).toHaveCount(14);
  const before = await tiles(ben!);
  await ben!.close();
  const again = await device(browser);
  await again.goto(link);
  await again.getByLabel('Dein Name').fill('Ben neu');
  await again.getByRole('button', { name: 'Mitspielen' }).click();
  await expect(again.getByText('Die Partie läuft schon')).toBeVisible();
  await anna!.getByRole('button', { name: 'Ben neu bekommt den Platz von Ben' }).click({ timeout: 25_000 });
  await expect(rackTiles(again)).toHaveCount(14);
  expect(await tiles(again)).toEqual(before);
});

test('ohne den Fehlenden zu zweit weiter', async ({ browser }) => {
  const { pages: [anna, ben, cem] } = await startGame(browser, ['Anna', 'Ben', 'Cem']);
  await expect(rackTiles(cem!)).toHaveCount(14);
  await ben!.close();
  anna!.on('dialog', (d) => d.accept());
  await expect(cem!.getByText('Ben ist gerade nicht verbunden')).toBeVisible({ timeout: 25_000 });
  await expect(cem!.getByRole('button', { name: 'Ohne Ben weiterspielen' })).toHaveCount(0);
  await anna!.getByRole('button', { name: 'Ohne Ben weiterspielen' }).click();
  await expect(cem!.getByText('Ben ist gerade nicht verbunden')).toBeHidden();
  const { active } = await byTurn([anna!, cem!]);
  await active.getByRole('button', { name: 'Ziehen' }).click();
  await expect(rackTiles(active)).toHaveCount(15);
});
