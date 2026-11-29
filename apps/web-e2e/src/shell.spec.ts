import { expect, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

test('desktop: sidebar navigation moves focus to the new heading', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await register(page, uniqueEmail());

  const sidebar = page.locator('hh-sidebar');
  await expect(
    sidebar.getByRole('link', { name: 'Áttekintés' }),
  ).toHaveAttribute('aria-current', 'page');

  await sidebar.getByRole('link', { name: 'Labortrendek' }).click();
  await expect(page).toHaveURL('/labs');
  await expect(page).toHaveTitle('Labortrendek · Consilium');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('keyboard: the skip link is first and jumps to the content', async ({
  page,
}) => {
  await register(page, uniqueEmail());
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Ugrás a tartalomra' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});

test('mobile 375 px: tab bar, More sheet, no horizontal scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());

  await expect(page.locator('hh-sidebar')).toBeHidden();
  const tabs = page.locator('hh-tab-bar');
  await expect(tabs).toBeVisible();

  await tabs.getByRole('link', { name: 'Konzílium' }).click();
  await expect(page).toHaveURL('/consult');

  const menu = page.getByRole('button', { name: 'További oldalak' });
  await menu.click();
  const sheet = page.getByRole('dialog', { name: 'További oldalak' });
  await expect(sheet.getByRole('link', { name: 'Beállítások' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(menu).toBeFocused();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
