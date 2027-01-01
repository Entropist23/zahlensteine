import { expect, test, type Page } from '@playwright/test';
import { byTurn, rackTiles, startGame } from './helpers';

const css = (page: Page, selector: string, name: string) =>
  page.locator(selector).first().evaluate((el, n) => getComputedStyle(el).getPropertyValue(n), name);
const press = (page: Page, group: string, name: string) =>
  page.getByRole('group', { name: group }).getByRole('button', { name, exact: true }).click();
const GREEN = 'rgb(8, 128, 43)';

test('Dreieck ist von Anfang an grün, Änderungen gelten sofort und nach dem Neuladen', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Steine gestalten' }).click();
  expect(await css(page, '.preview .orange i', 'background-color')).toBe(GREEN);
  await press(page, 'Farbe', 'Pink');
  await press(page, 'Symbol', 'Herz');
  expect(await css(page, '.preview .orange i', 'background-color')).toBe('rgb(255, 111, 181)');
  await expect(page.locator('.preview .orange i')).toHaveText(/♥/);

  await page.getByRole('button', { name: 'Raute ändern' }).click();
  await press(page, 'Symbol', 'Kreis');
  await expect(page.locator('.preview .black i')).toHaveText('◆');
  await page.getByLabel('Eigene Farbe').fill('#ff70b0');
  await expect(page.getByText('Herz und Kreis haben sehr ähnliche Farben.')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Steine gestalten' }).click();
  await expect(page.locator('.preview .orange i')).toHaveText(/♥/);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Voreinstellung wiederherstellen' }).click();
  expect(await css(page, '.preview .orange i', 'background-color')).toBe(GREEN);
  await expect(page.locator('.notes p')).toHaveCount(0);
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('während der Partie: wirkt auf den eigenen Tisch, nicht bei anderen', async ({ browser }) => {
  const { pages } = await startGame(browser, ['Anna', 'Ben']);
  const { active, others: [other] } = await byTurn(pages);
  await active.getByRole('button', { name: 'Steine', exact: true }).click();
  await press(active, 'Aufbau', 'Ganz farbig');
  for (const size of ['Steingröße', 'Zahlengröße', 'Symbolgröße']) await press(active, size, 'Sehr groß');
  await active.screenshot({ path: 'test-results/konfigurator-handy.png' });
  await active.keyboard.press('Escape');
  await expect(active.getByRole('dialog')).toHaveCount(0);
  await expect(rackTiles(active)).toHaveCount(14);
  for (const tile of await rackTiles(active).all()) await expect(tile).toBeInViewport({ ratio: 1 });
  expect((await rackTiles(active).first().boundingBox())!.width).toBeGreaterThan(45);
  await active.screenshot({ path: 'test-results/tisch-gross.png' });
  expect(Math.round((await rackTiles(other!).first().boundingBox())!.width)).toBe(40);
  await active.getByRole('button', { name: 'Ziehen' }).click();
  await expect(rackTiles(active)).toHaveCount(15);
});

// Jedes Gerät bringt eine andere Schrift mit. Verdana und DejaVu Sans sind besonders breit.
for (const font of ['system-ui', "Verdana, 'DejaVu Sans'"]) test(`Zahl und Symbol passen in jeder Größe in den Stein: ${font}`, async ({ page }) => {
  await page.goto('/');
  await page.addStyleTag({ content: `:root { font-family: ${font} !important; }` });
  await page.getByRole('button', { name: 'Steine gestalten' }).click();
  for (const number of ['Normal', 'Sehr groß']) {
    for (const symbol of ['Normal', 'Sehr groß']) {
      await press(page, 'Zahlengröße', number);
      await press(page, 'Symbolgröße', symbol);
      const over = await page.locator('.preview .tile').evaluateAll((tiles) =>
        tiles.filter((tile) => {
          const box = tile.getBoundingClientRect();
          return [...tile.children].some((part) => {
            const range = document.createRange();
            range.selectNodeContents(part);
            const text = range.getBoundingClientRect();
            return text.left < box.left || text.right > box.right;
          });
        }).length,
      );
      expect([number, symbol, over]).toEqual([number, symbol, 0]);
    }
  }
  await page.setViewportSize({ width: 390, height: 780 });
  await page.screenshot({ path: `test-results/konfigurator-${font.slice(0, 6)}.png` });
  await page.getByRole('button', { name: 'Voreinstellung wiederherstellen' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Voreinstellung wiederherstellen' })).toBeInViewport({ ratio: 1 });
});
