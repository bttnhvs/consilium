import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'correct horse battery';

/** A fresh, obviously fictional account per test. */
export function uniqueEmail(): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `e2e-${id}@example.com`;
}

export async function register(page: Page, email: string): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('E-mail-cím').fill(email);
  await page.getByLabel('Jelszó', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Fiók létrehozása' }).click();
  await expect(page).toHaveURL('/');
}

export async function login(page: Page, email: string): Promise<void> {
  await page.getByLabel('E-mail-cím').fill(email);
  await page.getByLabel('Jelszó', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Belépés' }).click();
}
