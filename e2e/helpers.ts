import { expect, type Browser, type Page } from '@playwright/test';

/** Eigenes Gerät: getrennter Speicher. */
export async function device(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

export async function hostGame(page: Page, name: string, turnLimit = 'ohne Limit'): Promise<string> {
  await page.goto('/');
  await page.getByLabel('Dein Name').fill(name);
  await page.getByLabel('Zugzeit').selectOption({ label: turnLimit });
  await page.getByRole('button', { name: 'Spiel eröffnen' }).click();
  const link = page.getByLabel('Einladungslink');
  await expect(link).toBeVisible();
  return link.inputValue();
}

export async function joinGame(page: Page, link: string, name: string): Promise<void> {
  await page.goto(link);
  await page.getByLabel('Dein Name').fill(name);
  await page.getByRole('button', { name: 'Mitspielen' }).click();
  await expect(page.getByText('Der Gastgeber startet')).toBeVisible();
}

/** Eröffnet, lädt ein und startet. */
export async function startGame(browser: Browser, names: string[], turnLimit?: string): Promise<{ pages: Page[]; link: string }> {
  const pages = await Promise.all(names.map(() => device(browser)));
  const link = await hostGame(pages[0]!, names[0]!, turnLimit);
  for (let i = 1; i < names.length; i++) await joinGame(pages[i]!, link, names[i]!);
  await expect(pages[0]!.getByRole('listitem')).toHaveCount(names.length);
  await pages[0]!.getByRole('button', { name: 'Spiel starten' }).click();
  return { pages, link };
}
