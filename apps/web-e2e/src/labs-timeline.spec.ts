import { expect, test } from '@playwright/test';
import { pickPdf, register, uniqueEmail, uploadFirstDocument } from './support';

test('two lab reports give one trend; a corrected date moves the value', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await register(page, uniqueEmail());
  await page.goto('/labs');
  await page.getByRole('link', { name: 'Laborlelet feltöltése' }).click();
  await uploadFirstDocument(page);
  await pickPdf(page, 'masik lelet');
  const rows = page.getByRole('link', { name: /MINTAADAT – laborlelet/ });
  await expect(rows).toHaveCount(2, { timeout: 20_000 });

  // The sample data has one date; correct it on one of the documents.
  await rows.first().click();
  await page.getByRole('button', { name: 'Dátum javítása' }).click();
  await page.getByLabel('Dátum', { exact: true }).fill('2025-03-02');
  await page.getByRole('button', { name: 'Mentés' }).click();
  await expect(page.getByText('Kézzel javítva')).toBeVisible();

  const sidebar = page.locator('hh-sidebar');
  await sidebar.getByRole('link', { name: 'Labortrendek' }).click();
  await page
    .getByRole('navigation', { name: 'Laborelem' })
    .getByRole('button', { name: /Ferritin/ })
    .click();
  await expect(page).toHaveURL('/labs?analyte=ferritin');
  await expect(
    page.getByRole('img', { name: /^Ferritin, 2 mérés: 2025\. márc\. 2\. 11/ }),
  ).toBeVisible();
  await page
    .getByRole('row', { name: /2025\. márc\. 2\./ })
    .getByRole('link', { name: /Példa Labor Kft\./ })
    .click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+\?page=1$/);

  await sidebar.getByRole('link', { name: 'Idővonal' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    /2026/,
    /2025/,
  ]);
  await expect(page.getByText('2 érték a tartományon kívül')).toHaveCount(2);
  await page.getByRole('button', { name: /^Labor/ }).click();
  await expect(page).toHaveURL('/timeline?specialty=laboratory');
  await page
    .getByRole('link', { name: /MINTAADAT/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);

  // The diagnosis is offered, and a refused one is not offered again.
  await sidebar.getByRole('link', { name: 'Profil' }).click();
  const offer = page.getByRole('region', {
    name: 'Felvegyük az állapotaid közé?',
  });
  await expect(offer).toContainText('Vashiány (BNO: E61.1)');
  await offer.getByRole('button', { name: 'Nem kell' }).click();
  await expect(offer).toBeHidden();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Betegségek, állapotok' }),
  ).toBeVisible();
  await expect(offer).toBeHidden();
});

test('a document without a date leads to its date field', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/documents');
  await uploadFirstDocument(page);
  const row = page.getByRole('link', { name: /MINTAADAT – laborlelet/ });
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.click();
  await page.getByRole('button', { name: 'Dátum javítása' }).click();
  const date = page.getByLabel('Dátum', { exact: true });
  await date.fill('');
  await page.getByRole('button', { name: 'Mentés' }).click();
  await expect(page.getByText('Kézzel javítva')).toBeVisible();

  await page.goto('/timeline');
  await page.getByRole('link', { name: /^Dátum megadása/ }).click();
  await expect(date).toBeFocused();
  await date.fill('2026-01-05');
  await page.getByRole('button', { name: 'Mentés' }).click();
  await expect(page.getByText('2026. jan. 5.').first()).toBeVisible();
  await page.goto('/timeline');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/2026/);
});
