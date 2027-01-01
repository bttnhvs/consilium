import { expect, test } from '@playwright/test';
import { register, uniqueEmail, uploadFirstDocument } from './support';

test('a shared link opens the chosen document without signing in, until it is revoked', async ({
  page,
  browser,
}) => {
  await register(page, uniqueEmail());
  await page.goto('/documents');
  await uploadFirstDocument(page);

  await page.goto('/shares');
  await page.getByRole('button', { name: 'Új link' }).click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: 'Link készítése' }).click();
  await expect(drawer.getByRole('alert')).toContainText('Válassz legalább');
  await drawer.getByRole('checkbox').check();
  await drawer.getByText('1 nap').click();
  await drawer.getByLabel('Kinek adod?').fill('Kitalált doktor');
  await drawer.getByRole('button', { name: 'Link készítése' }).click();
  const url = await drawer.getByLabel('Link', { exact: true }).inputValue();
  expect(url).toMatch(/\/s\/[\w-]{43}$/);
  await drawer.getByRole('button', { name: 'Bezárás' }).click();

  const stranger = await browser.newPage();
  await stranger.setViewportSize({ width: 375, height: 812 });
  await stranger.goto(url);
  await expect(
    stranger.getByRole('heading', { name: 'Megosztott leletek' }),
  ).toBeVisible();
  // The name is for the owner only.
  await expect(stranger.getByText('Kitalált doktor')).toHaveCount(0);
  await stranger.getByRole('button', { name: 'Megnyitás' }).click();
  await expect(stranger.getByText('1 / 2')).toBeVisible();
  const download = stranger.waitForEvent('download');
  await stranger.getByRole('button', { name: 'Letöltés' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);

  await page.reload();
  const row = page.getByRole('listitem').filter({ hasText: 'Kitalált doktor' });
  await expect(row).toContainText('1 megnyitás');
  await row.getByRole('button', { name: 'Visszavonás' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Visszavonás' })
    .click();
  await expect(page.getByText('Nincs élő linked')).toBeVisible();

  await stranger.reload();
  await expect(stranger.getByRole('heading', { level: 1 })).toHaveText(
    'Ez a link már nem él',
  );
  await stranger.close();
});
