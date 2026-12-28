import { expect, test } from '@playwright/test';
import { createAccount, uniqueEmail } from './support';

test('first steps fill the profile; lists can be edited and deleted', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await createAccount(page, uniqueEmail());

  await page.getByLabel('Születési dátum').fill('1990-04-12');
  await page.getByRole('radio', { name: 'Nő' }).check();
  await page.getByLabel('Magasság (cm)').fill('16');
  await page.getByRole('button', { name: 'Mentés és tovább' }).click();
  await expect(page.getByText('30 és 250 cm közötti')).toBeVisible();
  await expect(page.getByLabel('Magasság (cm)')).toBeFocused();
  await page.getByLabel('Magasság (cm)').fill('168');
  await page.getByRole('button', { name: 'Mentés és tovább' }).click();
  await expect(
    page.getByRole('heading', { name: 'Mivel kezdjük?' }),
  ).toBeFocused();
  await page.getByRole('link', { name: 'Feltöltök egy leletet' }).click();
  await expect(page).toHaveURL('/documents');

  await page.goto('/profile');
  const basics = page.getByRole('region', { name: 'Alapadatok' });
  await expect(basics).toContainText('1990. április 12.');
  await expect(basics).toContainText('168 cm');
  await basics.getByRole('button', { name: 'Szerkesztés' }).click();
  await basics.getByLabel('Vércsoport').selectOption('A+');
  await basics.getByRole('button', { name: 'Mentés' }).click();
  await expect(basics.getByRole('definition').last()).toHaveText('A+');

  const add = page.getByRole('button', { name: 'Allergia hozzáadása' });
  await add.click();
  const drawer = page.getByRole('dialog', { name: 'Allergia hozzáadása' });
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer.getByText('Add meg, mire vagy allergiás.')).toBeVisible();
  await drawer.getByLabel('Mire vagy allergiás?').fill('penicillin');
  await drawer.getByLabel('Súlyosság').selectOption('enyhe');
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer).toBeHidden();
  await expect(add).toBeFocused();
  const allergies = page.getByRole('region', { name: 'Allergiák' });
  await expect(allergies).toContainText('Súlyosság: enyhe');

  await page.getByRole('button', { name: 'Állapot hozzáadása' }).click();
  await page.getByLabel('Megnevezés').fill('pajzsmirigy-alulműködés');
  await page.getByLabel(/^Mióta/).fill('2019');
  await page.getByRole('button', { name: 'Mentés' }).click();
  await expect(page.getByText('2019 óta')).toBeVisible();

  await page.getByRole('button', { name: 'penicillin törlése' }).click();
  await page
    .getByRole('dialog', { name: 'Törlöd ezt: penicillin?' })
    .getByRole('button', { name: 'Törlés' })
    .click();
  await expect(allergies).toContainText('Nincs megadva allergia.');
});
