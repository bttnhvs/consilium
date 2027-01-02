import { expect, test } from '@playwright/test';
import { addPressure, register, uniqueEmail } from './support';

test('a reading typed in shows up in the chart, the list and the overview', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/measurements');
  await expect(
    page.getByRole('heading', { name: 'Magától, a telefonodról' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Mérés hozzáadása' }).click();
  const drawer = page.getByRole('dialog', { name: 'Mérés hozzáadása' });
  await drawer.getByLabel('Szisztolés (Hgmm)').fill('76');
  await drawer.getByLabel('Diasztolés (Hgmm)').fill('118');
  await drawer.getByRole('button', { name: 'Mérés mentése' }).click();
  await expect(drawer.getByText('Nem cserélted fel a kettőt?')).toBeVisible();
  await expect(drawer.getByLabel('Diasztolés (Hgmm)')).toBeFocused();

  await drawer.getByLabel('Szisztolés (Hgmm)').fill('118');
  await drawer.getByLabel('Diasztolés (Hgmm)').fill('76');
  await drawer.getByRole('button', { name: 'Mérés mentése' }).click();
  await expect(drawer).toBeHidden();
  await expect(
    page.getByRole('img', { name: /Vérnyomás az elmúlt 30 napban, 1 mérés/ }),
  ).toBeVisible();

  // Very high: a fixed notice instead of a silent save.
  await page.getByRole('button', { name: 'Mérés hozzáadása' }).click();
  await drawer.getByLabel('Szisztolés (Hgmm)').fill('186');
  await drawer.getByLabel('Diasztolés (Hgmm)').fill('112');
  await drawer.getByRole('button', { name: 'Mérés mentése' }).click();
  await expect(drawer.getByRole('alert')).toContainText('hívd a 112-t');
  await page.keyboard.press('Escape');

  const readings = page.getByRole('region', { name: 'Legutóbbi mérések' });
  await expect(readings.getByRole('listitem')).toHaveCount(2);
  await readings
    .getByRole('listitem')
    .filter({ hasText: '186/112' })
    .getByRole('button')
    .click();
  await page
    .getByRole('dialog', { name: 'Törlöd ezt a mérést?' })
    .getByRole('button', { name: 'Törlés' })
    .click();
  await expect(readings.getByRole('listitem')).toHaveCount(1);

  await page.goto('/');
  await expect(
    page.getByRole('region', { name: 'Friss mérések' }),
  ).toContainText('118/76');
});

test('sleep and steps are typed in for a day and shown as bars', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/measurements');
  const drawer = page.getByRole('dialog', { name: 'Mérés hozzáadása' });
  const open = () =>
    page.getByRole('button', { name: 'Mérés hozzáadása' }).click();
  await open();
  await drawer.getByRole('button', { name: 'Alvás' }).click();
  await drawer.getByLabel('Óra').fill('7');
  await drawer.getByLabel('Perc').fill('75');
  await drawer.getByRole('button', { name: 'Mérés mentése' }).click();
  await expect(drawer.getByText('0 és 59 közötti számot')).toBeVisible();
  await drawer.getByLabel('Perc').fill('20');
  await drawer.getByRole('button', { name: 'Mérés mentése' }).click();
  await expect(
    page.getByRole('img', { name: /Alvás .* Napi átlag 7.ó 20.p/ }),
  ).toBeVisible();
  // The chosen chip is at the end of a row wider than the phone.
  await page.goto('/measurements?kind=sleep');
  await expect(
    page.getByRole('button', { name: 'Alvás', exact: true }),
  ).toBeInViewport({ ratio: 1 });

  await open();
  await drawer.getByRole('button', { name: 'Lépésszám' }).click();
  await drawer.getByLabel('Hány lépést tettél meg?').fill('8404');
  const day = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  await drawer.getByLabel('Melyik napon?').fill(day);
  await drawer.getByRole('button', { name: 'Mérés mentése' }).click();
  await expect(
    page.getByRole('img', { name: /Lépésszám .* 1 nap adata/ }),
  ).toBeVisible();

  await page.goto('/');
  const cards = page.getByRole('region', { name: 'Friss mérések' });
  await expect(cards).toContainText('7 ó 20 p');
  await expect(cards).toContainText(/8\s?404/);
});

test('a CSV file is checked first, imported once, and can be undone', async ({
  page,
}) => {
  await register(page, uniqueEmail());
  await page.goto('/devices');
  const importFile = async () => {
    await page.getByRole('button', { name: 'Fájl importálása' }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Fájl kiválasztása' }).click();
    await (
      await chooser
    ).setFiles({
      name: 'kitalalt.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'date,weight\n03/04/2026 7:00,63.4\n05/04/2026 7:00,63.1\n,62\n',
      ),
    });
    return page.getByRole('dialog', { name: 'Ellenőrizd importálás előtt' });
  };

  const drawer = await importFile();
  await expect(drawer.getByText('3. sor')).toBeHidden();
  await expect(drawer.getByText('4. sor: hiányzik a dátum')).toBeVisible();
  const save = drawer.getByRole('button', { name: '2 mérés importálása' });
  await expect(save).toBeDisabled();
  await drawer.getByLabel(/Előbb a nap/).check();
  await expect(drawer.getByRole('cell', { name: '63,4' })).toBeVisible();
  await save.click();
  await expect(page.getByText('kitalalt.csv')).toBeVisible();

  const again = await importFile();
  await again.getByLabel(/Előbb a nap/).check();
  await expect(again.getByText('2 már megvan, kimarad')).toBeVisible();
  await expect(
    again.getByRole('button', { name: '0 mérés importálása' }),
  ).toBeDisabled();
  await page.keyboard.press('Escape');

  await page
    .getByRole('button', { name: 'kitalalt.csv, import törlése' })
    .click();
  await page
    .getByRole('dialog', { name: 'Törlöd ezt az importot?' })
    .getByRole('button', { name: 'Törlés' })
    .click();
  await expect(page.getByText('kitalalt.csv', { exact: true })).toBeHidden();
});

test('a specialist answers from home readings; the source opens them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await addPressure(page, 118, 76, 1);
  await addPressure(page, 124, 80);

  await page.goto('/consult');
  await page.getByRole('button', { name: 'Egy szakértő' }).click();
  await page.getByRole('button', { name: 'Kardiológus' }).click();
  await expect(page.getByText('vérnyomás- és pulzusméréseidet')).toBeVisible();
  const field = page.getByLabel('Kérdés, a válaszadó: kardiológus');
  await field.fill('Hogyan alakult a vérnyomásom?');
  await field.press('Enter');
  await page
    .getByRole('dialog', { name: 'Mielőtt az AI az adataiddal dolgozik' })
    .getByRole('button', { name: 'Elfogadom' })
    .click();

  const answer = page.getByRole('region', { name: 'Válasz', exact: true });
  await expect(answer).toContainText('átlaga 121/78 Hgmm');
  await answer
    .getByRole('button', { name: 'Forrás: Vérnyomás, utolsó 30 nap' })
    .click();
  const panel = page.getByRole('dialog', { name: 'Saját méréseid' });
  await expect(panel).toContainText('121/78');
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await panel.getByRole('link', { name: 'Grafikon' }).click();
  await expect(page).toHaveURL(/measurements\?kind=blood_pressure&days=30/);

  // The answer keeps its text, but not the readings themselves.
  const readings = page.getByRole('region', { name: 'Legutóbbi mérések' });
  for (const left of [2, 1]) {
    await expect(readings.getByRole('listitem')).toHaveCount(left);
    await readings.getByRole('listitem').first().getByRole('button').click();
    await page
      .getByRole('dialog', { name: 'Törlöd ezt a mérést?' })
      .getByRole('button', { name: 'Törlés' })
      .click();
  }
  await expect(
    page.getByRole('heading', { name: 'Magától, a telefonodról' }),
  ).toBeVisible();
  await page.goBack();
  await expect(answer).toContainText('A méréseket törölted');
});
