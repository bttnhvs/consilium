import { expect, test } from '@playwright/test';
import { login, PASSWORD, register, uniqueEmail } from './support';

test('an anonymous visitor is sent to the login page', async ({ page }) => {
  await page.goto('/labs');
  await expect(page).toHaveURL('/login?returnUrl=%2Flabs');
  await expect(page).toHaveTitle('Belépés · Consilium');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Belépés');
});

test('register, see the empty overview, stay signed in, sign out', async ({
  page,
}) => {
  await register(page, uniqueEmail());

  await expect(page).toHaveTitle('Áttekintés · Consilium');
  await expect(page.getByText('Még nincs adatod')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Első lelet feltöltése' }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByText('Még nincs adatod')).toBeVisible();

  await page.getByRole('button', { name: 'Kijelentkezés' }).click();
  await expect(page).toHaveURL('/login');
  await page.goto('/');
  await expect(page).toHaveURL('/login');
});

test('wrong password shows an error; the right one returns to the deep link', async ({
  page,
  context,
}) => {
  const email = uniqueEmail();
  await register(page, email);
  await context.clearCookies();

  await page.goto('/measurements');
  await expect(page).toHaveURL('/login?returnUrl=%2Fmeasurements');

  await page.getByLabel('E-mail-cím').fill(email);
  await page.getByLabel('Jelszó', { exact: true }).fill(`${PASSWORD}!`);
  await page.getByRole('button', { name: 'Belépés' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Hibás e-mail-cím vagy jelszó.',
  );

  await login(page, email);
  await expect(page).toHaveURL('/measurements');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mérések');
});

test('registering an existing email is refused', async ({ page, context }) => {
  const email = uniqueEmail();
  await register(page, email);
  await context.clearCookies();

  await page.goto('/register');
  await page.getByLabel('E-mail-cím').fill(email.toUpperCase());
  await page.getByLabel('Jelszó', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Fiók létrehozása' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Ezzel az e-mail-címmel már van fiók',
  );
});
