import { expect, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

test('the emergency card shows the profile and keeps the typed name on the page only', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.evaluate(() =>
    fetch('/api/v1/allergies', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        substance: 'Kitalált pollen',
        reaction: null,
        severity: 'severe',
      }),
    }),
  );
  await page.goto('/profile');
  await page.getByRole('link', { name: 'Sürgősségi kártya' }).click();
  const preview = page.getByRole('region', { name: 'Előnézet' });
  await expect(preview).toContainText('Kitalált pollen (súlyos / severe)');
  await expect(preview).toContainText('Nincs megadva / Not given');

  await page.getByLabel('Neved').fill('Minta Mária');
  await expect(preview).toContainText('Minta Mária');
  const download = page.waitForEvent('download');
  await preview.getByRole('button').click();
  expect((await download).suggestedFilename()).toBe(
    'consilium-emergency-card.pdf',
  );
  await page.reload();
  await expect(preview).toContainText('Kitalált pollen');
  await expect(preview).not.toContainText('Minta Mária');
});
