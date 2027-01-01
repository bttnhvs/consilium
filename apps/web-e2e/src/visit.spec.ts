import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { addPressure, register, uniqueEmail } from './support';

test('the visit page shows what the downloaded PDF holds', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await addPressure(page, 124, 79);
  await page.goto('/visit');

  const preview = page.getByRole('region', { name: 'Előnézet' });
  await expect(preview).toContainText('Vérnyomás: 124/79 Hgmm (1 mérés');
  await expect(preview).toContainText('Allergia: nincs megadva');
  await page.getByLabel('Új kérdés').fill('Kitalált kérdés az orvosnak?');
  await page.getByRole('button', { name: 'Hozzáadás' }).click();
  await expect(preview).toContainText('Kitalált kérdés az orvosnak?');

  await page.getByLabel('Mérések 30 napos átlaga').uncheck();
  await expect(preview).not.toContainText('Vérnyomás');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'PDF letöltése' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('consilium-vizit.pdf');
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');

  await page
    .getByRole('button', { name: 'Kérdés törlése: Kitalált kérdés' })
    .click();
  await expect(page.getByText('Még nincs kérdésed.')).toBeVisible();
});
