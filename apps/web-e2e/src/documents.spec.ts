import { expect, test } from '@playwright/test';
import { register, uniqueEmail, uploadFirstDocument } from './support';

test('upload a PDF, open it in the viewer, then delete it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await register(page, uniqueEmail());
  await page.goto('/documents');
  await expect(
    page.getByRole('heading', { name: 'Még nincs feltöltött dokumentumod' }),
  ).toBeVisible();

  await uploadFirstDocument(page);

  // The server must run with LLM_PROVIDER=fake: canned data, no outside call.
  const row = page.getByRole('link', { name: /MINTAADAT – laborlelet/ });
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);

  const viewer = page.getByRole('region', { name: 'Eredeti dokumentum' });
  await expect(viewer.getByText('Eredeti, 2 oldal')).toBeVisible();
  await expect(viewer.getByText('1 / 2')).toBeVisible();
  await viewer.getByRole('button', { name: 'Következő oldal' }).click();
  await expect(viewer.getByText('2 / 2')).toBeVisible();
  await expect(
    viewer.getByRole('img', { name: 'Az eredeti dokumentum 2. oldala' }),
  ).toBeVisible();

  // Extracted data reaches the page (status "ready").
  await expect(page.getByRole('row', { name: /Ferritin/ })).toBeVisible();

  await page.getByRole('button', { name: 'Törlés' }).click();
  const confirm = page.getByRole('dialog', {
    name: 'Törlöd a dokumentumot?',
  });
  await confirm.getByRole('button', { name: 'Végleges törlés' }).click();
  await expect(page).toHaveURL('/documents');
  await expect(page.getByText('Dokumentum törölve.')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Még nincs feltöltött dokumentumod' }),
  ).toBeVisible();
});

test('explain a document in plain words and ask about it', async ({ page }) => {
  await register(page, uniqueEmail());
  await page.goto('/documents');
  await uploadFirstDocument(page);
  await page
    .getByRole('link', { name: /MINTAADAT/ })
    .click({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Magyarázd el közérthetően' }).click();
  await expect(page.getByText('A vasat raktározó fehérje.')).toBeVisible();
  await expect(page.getByText('nem orvosi vélemény')).toBeVisible();
  await page.reload();
  await expect(page.getByText('A vasat raktározó fehérje.')).toBeVisible();

  // Fills the question in, but does not send it.
  await page.getByRole('button', { name: 'Kérdezz erről' }).click();
  await expect(page).toHaveURL('/consult');
  await expect(page.getByLabel('Kérdés a konzíliumnak')).toHaveValue(
    /MINTAADAT – laborlelet/,
  );
  await expect(
    page.getByRole('heading', { name: 'Kérdezd a konzíliumot' }),
  ).toBeVisible();
});
