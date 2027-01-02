/**
 * Draws the favicon and the icons of the installed web app from
 * docs/ux/app-icon.svg.
 *   node tools/media/icons.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const root = new URL('../../', import.meta.url);
const svg = readFileSync(new URL('docs/ux/app-icon.svg', root), 'base64');
const icons = [
  // Shown as they are, so they bring their own rounded corners.
  { name: 'icon-192', size: 192, radius: 22 },
  { name: 'icon-512', size: 512, radius: 22 },
  // The system cuts these to its own shape.
  { name: 'icon-maskable-512', size: 512, radius: 0 },
  { name: 'apple-touch-icon', size: 180, radius: 0 },
  // Small in a browser tab, so the drawing fills more of it.
  { name: 'favicon', size: 48, radius: 22, zoom: 1.5 },
];

/** An .ico file is a short header around one PNG. */
function ico(png, size) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // an icon
  header.writeUInt16LE(1, 4); // one picture
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  return Buffer.concat([header, png]);
}

const browser = await chromium.launch();
for (const { name, size, radius, zoom = 1 } of icons) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  await page.setContent(
    `<body style="margin:0;overflow:hidden;border-radius:${radius}vw;clip-path:inset(0 round ${radius}vw)"><img style="display:block;width:100vw;transform:scale(${zoom})" src="data:image/svg+xml;base64,${svg}">`,
  );
  await page.locator('img').evaluate((image) => image.decode());
  const png = await page.screenshot({ omitBackground: true });
  if (name === 'favicon') {
    writeFileSync(new URL('apps/web/public/favicon.ico', root), ico(png, size));
  } else {
    writeFileSync(new URL(`apps/web/public/icons/${name}.png`, root), png);
  }
  await page.close();
}
await browser.close();
