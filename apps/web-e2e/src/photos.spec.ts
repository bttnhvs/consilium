import { expect, type Page, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

/** One generated colour, no real photo. */
async function pickImage(page: Page, color: string): Promise<void> {
  const base64 = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    context.fillStyle = fill;
    context.fillRect(0, 0, 320, 240);
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  }, color);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Kép kiválasztása' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'kitalalt.png',
    mimeType: 'image/png',
    buffer: Buffer.from(base64, 'base64'),
  });
}

const statusOf = (page: Page, url: string): Promise<number> =>
  page.evaluate(async (target) => (await fetch(target)).status, url);

test('two photos are compared, and deleting them ends the series', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/photos');
  await expect(page.getByText('Az app nem értékeli a képeket.')).toBeVisible();

  await page.getByRole('button', { name: 'Új fotó' }).click();
  const drawer = page.getByRole('dialog', { name: 'Új fotó' });
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer.getByText('Válassz ki egy képet.')).toBeVisible();
  await pickImage(page, '#d9a98c');
  await drawer.getByLabel('Sorozat neve').fill('Kitalált anyajegy');
  await drawer.getByLabel('Testtáj').fill('bal vállamon');
  await drawer.getByLabel('Mikor készült?').fill('2026-01-15');
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer).toBeHidden();

  await page.getByRole('link', { name: /Kitalált anyajegy/ }).click();
  await expect(page.getByText('Ez az első kép.')).toBeVisible();
  await page.getByRole('button', { name: 'Új fotó ide' }).click();
  await pickImage(page, '#c98f6d');
  await drawer.getByLabel('Jegyzet (elhagyható)').fill('nem viszket');
  await drawer.getByRole('button', { name: 'Mentés' }).click();
  await expect(drawer).toBeHidden();

  const compare = page.getByRole('region', { name: 'Összehasonlítás' });
  const pictures = compare.getByRole('img');
  await expect(pictures).toHaveCount(2);
  for (const picture of await pictures.all()) {
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(320);
  }
  await compare.getByLabel('Húzd a határvonalat').press('Home');
  await expect(compare.getByRole('slider')).toHaveValue('0');

  // The link of a picture works only with its own signature.
  const src = (await pictures.first().getAttribute('src')) ?? '';
  expect(await statusOf(page, src)).toBe(200);
  expect(await statusOf(page, src.split('?')[0] ?? '')).toBe(404);

  const remove = page.getByRole('button', { name: /fotó törlése$/ });
  for (const left of [1, 0]) {
    await remove.first().click();
    await page.getByRole('button', { name: 'Végleges törlés' }).click();
    await expect(remove).toHaveCount(left);
  }
  await expect(page).toHaveURL('/photos');
  await expect(page.getByText('Még nincs fotód')).toBeVisible();
  expect(await statusOf(page, src)).toBe(404);
});
