import { expect, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

test('a symptom is written down; danger words bring up the fixed notice', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.getByRole('link', { name: 'Bejegyzés írása' }).click();
  await expect(page).toHaveURL('/symptoms');
  await expect(page.getByText('Még üres a naplód')).toBeVisible();

  const text = page.getByLabel('Mit tapasztalsz?');
  const save = page.getByRole('button', { name: 'Mentés' });
  await save.click();
  await expect(
    page.getByText('Írd le pár szóban, mit tapasztalsz.'),
  ).toBeVisible();
  await text.fill('Kitalált bejegyzés: este fejfájás');
  await page.getByLabel('Címkék (elhagyható)').fill('Fejfájás, este');
  await save.click();
  const days = page.getByRole('region', { name: 'Korábbi napok' });
  await expect(days).toContainText('Kitalált bejegyzés: este fejfájás');
  await expect(page.getByRole('alert')).toBeHidden();

  // The entry is saved, and the notice does not depend on a model.
  await text.fill('Szorít a mellkasom');
  await page.getByText('Erős', { exact: true }).click();
  await save.click();
  await expect(page.getByRole('alert')).toContainText('hívd a 112-t');
  await expect(page.getByRole('alert')).toContainText('senkinek nem szól');
  await expect(days).toContainText('Szorít a mellkasom');

  await days.getByRole('button', { name: /^fejfájás/ }).click();
  await expect(days).not.toContainText('Szorít a mellkasom');

  await page
    .getByRole('button', { name: /^Bejegyzés szerkesztése: Kitalált/ })
    .click();
  const drawer = page.getByRole('dialog', { name: 'Bejegyzés szerkesztése' });
  await drawer.getByLabel('Mit tapasztalsz?').fill('Javított bejegyzés');
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer).toBeHidden();
  await expect(days).toContainText('Javított bejegyzés');

  await page.goto('/timeline?specialty=symptoms');
  await expect(page.getByRole('link', { name: /Javított/ })).toBeVisible();
  await page.goto('/symptoms');
  await page
    .getByRole('button', { name: 'Bejegyzés törlése: Javított bejegyzés' })
    .click();
  await page
    .getByRole('dialog', { name: 'Törlöd a bejegyzést?' })
    .getByRole('button', { name: 'Törlés' })
    .click();
  await expect(days).not.toContainText('Javított bejegyzés');
});
