import { expect, test } from '@playwright/test';
import { register, uniqueEmail, uploadFirstDocument } from './support';

test('search from the top bar, filter, and open the hit at its page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await register(page, uniqueEmail());
  await page.goto('/search');
  await expect(
    page.getByRole('heading', { name: 'Még nincs miben keresni' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Első lelet feltöltése' }).click();
  await uploadFirstDocument(page);
  await expect(
    page.getByRole('link', { name: /MINTAADAT – laborlelet/ }),
  ).toBeVisible({ timeout: 20_000 });

  // Outside the search page the top bar searches on Enter.
  const field = page.getByRole('searchbox', { name: 'Keresés a leleteidben' });
  await field.fill('ferritint');
  await field.press('Enter');
  await expect(page).toHaveURL('/search?q=ferritint');
  const hit = page.getByRole('link', { name: /MINTAADAT – laborlelet/ });
  await expect(hit.locator('mark')).toHaveText('Ferritin');

  // On it, typing is enough, and the field keeps the focus.
  await field.fill('hemoglobin');
  await expect(page).toHaveURL('/search?q=hemoglobin');
  await expect(hit.locator('mark')).toHaveText('Hemoglobin');
  await expect(field).toBeFocused();

  await page.getByLabel('Szakterület').selectOption('Kardiológia');
  await expect(
    page.getByRole('heading', { name: 'Nincs találat' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Szűrők törlése' }).click();
  await expect(hit).toBeVisible();

  await page.getByRole('button', { name: /^Labor/ }).click();
  await expect(page).toHaveURL('/search?q=hemoglobin&type=lab');
  await hit.click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+\?page=1$/);
  await expect(
    page.getByRole('img', { name: 'Az eredeti dokumentum 1. oldala' }),
  ).toBeVisible();

  // The query and the filter survive Back and a reload.
  await page.goBack();
  await expect(field).toHaveValue('hemoglobin');
  await page.reload();
  await expect(hit).toBeVisible();
  await expect(page.getByRole('button', { name: /^Labor/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
