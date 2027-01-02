import { expect, type Locator, type Page, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

/** A drawn picture, 400 × 300: red, green, blue and white quarters. */
async function quarters(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 300;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    ['#f00', '#0f0', '#00f', '#fff'].forEach((color, i) => {
      context.fillStyle = color;
      context.fillRect((i % 2) * 200, i < 2 ? 0 : 150, 200, 150);
    });
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(url.split(',')[1] ?? '', 'base64');
}

/** Size and corner colours of a page in the overview: what is uploaded. */
function thumbnail(page: Page, n: number) {
  return page
    .getByRole('button', { name: `${n}. oldal szerkesztése` })
    .getByRole('presentation')
    .evaluate(async (image) => {
      const picture = image as HTMLImageElement;
      await picture.decode();
      const { naturalWidth: width, naturalHeight: height } = picture;
      const canvas = Object.assign(document.createElement('canvas'), {
        width,
        height,
      });
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(picture, 0, 0);
      const color = (x: number, y: number) =>
        [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]
          .map((value) => (value > 127 ? 1 : 0))
          .join('');
      return {
        size: [width, height],
        corners: [
          color(20, 20),
          color(width - 20, 20),
          color(20, height - 20),
          color(width - 20, height - 20),
        ],
      };
    });
}

async function middle(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('not on the screen');
  return {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
    width: box.width,
  };
}

test('photographed pages are turned, cropped and retaken before the upload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/documents');
  const buffer = await quarters(page);
  const photo = { name: 'kitalalt.png', mimeType: 'image/png', buffer };

  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Fájl kiválasztása' }).click();
  await (
    await chooser
  ).setFiles([
    photo,
    // Not a picture at all, as HEIC is for this browser.
    {
      name: 'IMG_1.heic',
      mimeType: 'image/heic',
      buffer: Buffer.from('kitalált'),
    },
  ]);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Elfogadom' })
    .click();
  await expect(page.getByText('IMG_1.heic')).toBeVisible();

  // A quarter turn to the right brings the blue corner to the top left.
  const first = page.getByRole('button', { name: '1. oldal szerkesztése' });
  const editor = page.getByRole('dialog', { name: '1. oldal' });
  await first.click();
  await editor.getByRole('button', { name: 'Forgatás' }).click();
  await editor.getByRole('button', { name: 'Kész' }).click();
  await expect(editor).toBeHidden();
  await expect(first).toBeFocused();
  expect(await thumbnail(page, 1)).toEqual({
    size: [300, 400],
    corners: ['001', '100', '111', '010'],
  });

  // Then the left half is cut off: by mouse, the rest with the arrow keys.
  await first.click();
  const corner = editor.getByRole('button', { name: 'Bal felső sarok' });
  await corner.hover(); // waits until the drawer has slid in
  const { x, y } = await middle(corner);
  const picture = await middle(editor.getByRole('img'));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + picture.width / 2, y, { steps: 5 });
  await page.mouse.up();
  await corner.press('ArrowRight');
  await expect(
    editor.getByRole('button', { name: 'Mégis a teljes kép kell' }),
  ).toBeVisible();
  await editor.getByRole('button', { name: 'Kész' }).click();
  await expect(editor).toBeHidden();
  const cropped = await thumbnail(page, 1);
  expect(cropped.corners).toEqual(['100', '100', '010', '010']);
  expect(cropped.size[0]).toBeGreaterThan(135);
  expect(cropped.size[0]).toBeLessThan(150);
  expect(cropped.size[1]).toBe(400);

  // The unreadable one says so, and a new photo takes its place.
  await page.getByRole('button', { name: '2. oldal szerkesztése' }).click();
  const second = page.getByRole('dialog', { name: '2. oldal' });
  await expect(second.getByText('nem tudja megmutatni')).toBeVisible();
  const camera = page.waitForEvent('filechooser');
  await second.getByRole('button', { name: 'Újrafotózás' }).click();
  await (await camera).setFiles(photo);
  await second.getByRole('button', { name: 'Nagyítás' }).click();
  await expect(
    second.getByRole('region', { name: 'Nagyított oldal' }),
  ).toBeVisible();
  await second.getByRole('button', { name: 'Kész' }).click();
  await expect(second).toBeHidden();
  expect((await thumbnail(page, 2)).size).toEqual([400, 300]);

  await page.getByRole('button', { name: 'Feltöltés 2 oldalként' }).click();
  await expect(
    page.getByText('Feltöltve. A feldolgozás elindult.'),
  ).toBeVisible();
});
