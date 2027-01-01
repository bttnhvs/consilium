import { expect, test } from '@playwright/test';
import { login, register, uniqueEmail, uploadFirstDocument } from './support';

test('settings: theme, consent and the language of the account', async ({
  page,
}) => {
  const email = uniqueEmail();
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, email);
  await page.goto('/documents');
  await uploadFirstDocument(page);
  await page.goto('/settings');

  await page.getByRole('button', { name: 'Sötét' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const usage = page.getByRole('region', { name: 'AI-használat' });
  await expect(usage.getByRole('row')).toHaveCount(5);

  const consent = page.getByRole('region', { name: 'AI-hozzájárulás' });
  await consent.getByRole('button', { name: 'Mihez járultam' }).click();
  await page.getByRole('dialog').getByRole('button').click();
  await consent.getByRole('button', { name: 'Visszavonás' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Visszavonás' })
    .click();
  await expect(consent).toContainText('Nincs megadva.');

  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
  // The account remembers the language, not only this browser.
  await page.evaluate(() => localStorage.clear());
  await page.goto('/login');
  await login(page, email);
  await expect(page.getByRole('link', { name: 'Overview' })).toBeVisible();
});
