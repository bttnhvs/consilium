import { expect, test } from '@playwright/test';
import { register, uniqueEmail, uploadFirstDocument } from './support';

const day = (offset: number) => {
  const date = new Date(Date.now() + offset * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

test('a repeating reminder gets its next date; a document offers one', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/reminders');
  await expect(page.getByText('Nincs közelgő teendőd')).toBeVisible();

  const drawer = page.getByRole('dialog', { name: 'Új emlékeztető' });
  await page.getByRole('button', { name: 'Emlékeztető' }).click();
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer.getByText('Írd be, mire emlékeztessünk.')).toBeVisible();
  await drawer.getByText('Szűrés', { exact: true }).click();
  await drawer.getByLabel('Mi az?').fill('Kitalált fogászati szűrés');
  await drawer.getByLabel('Mikor esedékes?').fill(day(-3));
  await drawer.getByLabel('Ismétlődés').selectOption('Félévente');
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer).toBeHidden();

  // Overdue ones are on the overview, too.
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Közelgő' })).toContainText(
    '3 napja esedékes',
  );
  await page.goto('/reminders');
  await page
    .getByRole('button', { name: 'Kitalált fogászati szűrés: megvolt' })
    .click();
  await expect(page.getByText('A következőt is felvettük')).toBeVisible();
  const later = page.getByRole('region', { name: 'Később' });
  await expect(later).toContainText('6 hónap múlva');
  await expect(page.getByText('Elvégezve (1)')).toBeVisible();

  // The sample document asks for a check-up: offered, never added by itself.
  await page.goto('/documents');
  await uploadFirstDocument(page);
  await expect(
    page.getByRole('link', { name: /MINTAADAT – laborlelet/ }),
  ).toBeVisible({ timeout: 20_000 });
  await page.goto('/reminders');
  const offer = page.getByRole('region', { name: 'Felvegyük a kontrollt?' });
  await expect(offer).toContainText('Kontroll vérvétel 3 hónap múlva');
  await offer.getByRole('button', { name: 'Felveszem' }).click();
  await expect(offer).toBeHidden();
  await expect(later).toContainText('Kontroll vérvétel');

  // Deleted, it is not offered again.
  await later
    .getByRole('button', { name: /Kontroll vérvétel.*szerkesztése/ })
    .click();
  await page.getByRole('button', { name: 'Törlés' }).click();
  await page
    .getByRole('dialog', { name: 'Törlöd az emlékeztetőt?' })
    .getByRole('button', { name: 'Törlés' })
    .click();
  await expect(later).not.toContainText('Kontroll vérvétel');
  await page.reload();
  await expect(later).toBeVisible();
  await expect(offer).toBeHidden();
});
