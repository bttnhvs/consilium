import { expect, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

test('a plan, its exercises and the ticks of the day', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/rehab');

  await page.getByRole('button', { name: 'Terv felvétele' }).click();
  const planForm = page.getByRole('dialog', { name: 'Új terv' });
  await planForm.getByRole('button', { name: 'Mentés' }).click();
  await expect(planForm.getByText('Írd be, mire való a terv.')).toBeVisible();
  await planForm.getByLabel('Mire való a terv?').fill('Kitalált csukló');
  await planForm.getByRole('button', { name: 'Mentés' }).click();
  await expect(planForm).toBeHidden();
  await expect(page.getByText('Kitalált csukló, 1. hét')).toBeVisible();

  await page.getByRole('button', { name: 'Gyakorlat', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Új gyakorlat' });
  await form.getByLabel('Gyakorlat neve').fill('Kitalált nyújtás');
  await form.getByLabel('Mennyit egyszerre?').fill('3 × 10');
  await form.getByLabel('Naponta hányszor?').selectOption('3');
  await form.getByRole('button', { name: 'Mentés' }).click();
  await expect(form).toBeHidden();

  const today = page.getByRole('region', { name: 'Mai gyakorlatok' });
  await expect(today).toContainText('3 × 10, naponta 3×');
  await today.getByRole('button', { name: '2. alkalom' }).click();
  await expect(today).toContainText('2 / 3');
  await today.getByRole('button', { name: '2. alkalom' }).click();
  await expect(today).toContainText('1 / 3');
  await page.reload();
  await expect(today).toContainText('1 / 3');
  const week = page.getByRole('region', { name: 'Az elmúlt 7 nap' });
  await expect(week.getByRole('listitem').last()).toContainText('1');

  await page.getByRole('button', { name: 'Terv lezárása' }).click();
  await page.getByRole('button', { name: 'Lezárás', exact: true }).click();
  await expect(page.getByText('Még nincs terved')).toBeVisible();
  await page.getByText('Lezárt tervek (1)').click();
  await page.getByRole('button', { name: /^Terv törlése/ }).click();
  await page.getByRole('button', { name: 'Végleges törlés' }).click();
  await expect(page.getByText('Lezárt tervek')).toBeHidden();
});
