import { expect, test } from '@playwright/test';
import { byTurn, rackTiles, startGame } from './helpers';

test('ganze Partie bis zur Abrechnung und die nächste', async ({ browser }) => {
  const { pages } = await startGame(browser, ['Anna', 'Ben']);
  const { active, others } = await byTurn(pages);
  const order = [active, others[0]!];
  for (let i = 0; i < 78; i++) {
    await order[i % 2]!.getByRole('button', { name: 'Ziehen' }).click();
  }
  await expect(rackTiles(active)).toHaveCount(53);
  await order[0]!.getByRole('button', { name: 'Passen' }).click();
  await order[1]!.getByRole('button', { name: 'Passen' }).click();

  const points: string[][] = [];
  for (const page of pages) {
    await expect(page.getByRole('heading', { name: /gewinnt|gewinnen/ })).toBeVisible();
    points.push(await page.locator('td.points').allTextContents());
  }
  expect(points[0]).toEqual(points[1]);
  const numbers = points[0]!.map((p) => Number(p.replace('−', '-').replace('+', '')));
  expect(numbers.length).toBe(2);
  // Gleichstand rundet ab, sonst ergibt die Summe null.
  expect(Math.abs(numbers[0]! + numbers[1]!)).toBeLessThanOrEqual(1);

  await expect(pages[1]!.getByRole('button', { name: 'Nächste Partie' })).toHaveCount(0);
  await pages[0]!.getByRole('button', { name: 'Nächste Partie' }).click();
  for (const page of pages) await expect(rackTiles(page)).toHaveCount(14);

  pages[0]!.on('dialog', (d) => d.accept());
  await pages[0]!.getByRole('button', { name: 'Beenden', exact: true }).click();
  await expect(pages[1]!.getByText('Der Gastgeber hat den Spielabend beendet.')).toBeVisible();
  await pages[0]!.getByRole('button', { name: 'Zum Startbildschirm' }).click();
  await expect(pages[0]!.getByRole('button', { name: 'Spiel eröffnen' })).toBeVisible();
  await expect(pages[0]!.getByRole('button', { name: 'Weiterspielen' })).toHaveCount(0);
});
