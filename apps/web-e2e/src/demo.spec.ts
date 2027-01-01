import { expect, test } from '@playwright/test';

/**
 * The public demo in its release form. Runs only when E2E_DEMO_URL names a
 * server started with DEMO_MODE=on (README, "Deploy the demo").
 */
const url = process.env['E2E_DEMO_URL'] ?? '';
// eslint-disable-next-line playwright/no-skipped-test -- needs its own server
test.skip(!url, 'needs a demo server');
test.use({ baseURL: url });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/start/);
  await page.getByRole('button', { name: 'Demó megnyitása' }).click();
  await expect(page.getByText('itt semmi nem menthető')).toBeVisible();
});

test('a stranger can look around without signing up', async ({ page }) => {
  await expect(page.getByText('2026. november 17., kedd')).toBeVisible();

  await page.goto('/documents');
  await page.getByRole('link', { name: /Zárójelentés: kézt/ }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(
    page.getByText('Jobb oldali kéztőalagút-műtét egynapos'),
  ).toBeVisible();

  await page.goto('/search?q=ferritin');
  await expect(
    page.getByRole('link', { name: /Laborlelet: vérkép/ }).first(),
  ).toBeVisible();
});

test('plays a recorded consultation with its sources', async ({ page }) => {
  test.setTimeout(120_000); // replayed with the pauses of a real answer
  await page.goto('/consult');
  await page
    .getByRole('button', { name: /Mit mutat a legutóbbi laborom/ })
    .click();
  await expect(page.getByText('Felvett válasz.')).toBeVisible();
  const answer = page.getByRole('region', { name: 'Válasz', exact: true });
  await answer
    .getByRole('button', { name: /Laborlelet/ })
    .first()
    .click({ timeout: 90_000 });
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('shows a note instead of a save button, and the server agrees', async ({
  page,
}) => {
  await page.goto('/symptoms');
  await expect(
    page.getByText('A demóban nem lehet menteni. Saját fiókban'),
  ).toBeVisible();
  const refused = await page.evaluate(async () => {
    const response = await fetch('/api/v1/symptoms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    return { status: response.status, body: await response.json() };
  });
  expect(refused.status).toBe(403);
  expect(refused.body.code).toBe('demo_read_only');
});

test('has an English patient too', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByText('nothing can be saved here')).toBeVisible();
  await page.goto('/symptoms');
  await expect(page.getByText('I was tired all day.')).toBeVisible();
});

test('has no sign-up and can be left', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Kilépés a demóból' }).click();
  await expect(page).toHaveURL(/\/start/);
  await page.goto('/register');
  await expect(page).toHaveURL(/\/start/);
});
