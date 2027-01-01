import { expect, test } from '@playwright/test';
import { pickPdf, register, uniqueEmail, uploadFirstDocument } from './support';

test('a new lab report brings up by itself what it changed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/insights');
  await expect(page.getByText('Nincs új észrevétel')).toBeVisible();

  await page.goto('/documents');
  // The fake provider gives this document the values of March.
  await uploadFirstDocument(page, 'korabbi minta');
  const rows = page.getByRole('link', { name: /MINTAADAT – laborlelet/ });
  await expect(rows).toHaveCount(1, { timeout: 20_000 });
  await pickPdf(page);
  await expect(rows).toHaveCount(2, { timeout: 20_000 });
  await page.goto('/');
  const block = page.getByRole('region', { name: /érték változott/ });
  await expect(block).toContainText('Ferritin: 21 → 11');

  await block.getByRole('link', { name: 'Összes észrevétel' }).click();
  const card = page.getByRole('article', { name: /érték változott/ });
  await expect(card.getByText('Új', { exact: true })).toBeVisible();
  await expect(card).toContainText('a tartomány alá került');
  await card.getByRole('button', { name: 'Kérdezd a konzíliumot' }).click();
  await expect(page.getByRole('textbox', { name: /Kérdés/ })).toHaveValue(
    /Ferritin/,
  );

  // A hidden one can be brought back.
  await page.goto('/insights');
  await expect(card.getByText('Új', { exact: true })).toBeHidden();
  await card.getByRole('button', { name: 'Elrejtés' }).click();
  await expect(card).toBeHidden();
  await page.getByText('Elrejtve (1)').click();
  await page.getByRole('button', { name: 'Visszahozom' }).click();
  await expect(card).toBeVisible();
});
