/**
 * README screenshots and the walkthrough video, taken from a running demo
 * (README, "Deploy the demo"):
 *   DEMO_URL=http://localhost:3200 node tools/media/record.mjs [shots|video]
 * Output: docs/screenshots/*.png and docs/demo.webm.
 */
import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const URL = process.env.DEMO_URL ?? 'http://localhost:3200';
const OUT = process.env.OUT ?? 'docs';
const RULES = process.env.E2E_HOST_RESOLVER_RULES;
const what = process.argv[2];

const browser = await chromium.launch({
  args: RULES ? [`--host-resolver-rules=${RULES}`] : [],
});

async function enter(options) {
  const context = await browser.newContext({
    locale: 'en-GB',
    timezoneId: 'Europe/Budapest',
    ...options,
  });
  const page = await context.newPage();
  await page.goto(URL);
  return { context, page };
}
const open = (page) => page.locator('.btn-primary').click();

async function shots() {
  const desktop = { width: 1280, height: 900 };
  const { context, page } = await enter({ viewport: desktop });
  await open(page);
  await page.waitForSelector('.demo-band');
  const shot = async (name, path, height = 900, ready) => {
    await page.setViewportSize({ width: 1280, height });
    await page.goto(URL + path, { waitUntil: 'networkidle' });
    if (ready) await ready.waitFor({ timeout: 90_000 });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/screenshots/${name}.png` });
  };
  await shot('overview-desktop', '/');
  await shot('search-desktop', '/search?q=ferritin', 760);
  await shot('labs-desktop', '/labs', 1100);
  await shot('measurements-desktop', '/measurements?kind=sleep&days=30', 1000);
  await shot(
    'consult-desktop',
    '/consult?q=tired',
    1360,
    page.getByRole('heading', { name: 'Questions for your doctor' }),
  );
  await context.close();
  const phone = await enter({
    viewport: { width: 375, height: 812 },
    colorScheme: 'dark',
  });
  await open(phone.page);
  await phone.page.waitForSelector('.demo-band');
  await phone.page.waitForTimeout(1200);
  await phone.page.screenshot({
    path: `${OUT}/screenshots/overview-mobile-dark.png`,
  });
  await phone.context.close();
}

async function video() {
  const size = { width: 1280, height: 720 };
  const dir = await mkdtemp(join(tmpdir(), 'consilium-'));
  const { context, page } = await enter({
    viewport: size,
    recordVideo: { dir, size },
  });
  const caption = async (text, seconds) => {
    await page.evaluate((value) => {
      let bar = document.getElementById('caption');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'caption';
        bar.style.cssText =
          'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9999;max-width:820px;padding:12px 22px;border-radius:10px;background:rgba(14,22,20,.94);color:#fff;font:600 20px/1.4 system-ui,sans-serif;text-align:center;pointer-events:none';
        document.body.append(bar);
      }
      bar.textContent = value;
    }, text);
    await page.waitForTimeout(seconds * 1000);
  };
  const go = async (name) => {
    await page
      .locator('nav')
      .getByRole('link', { name, exact: true })
      .first()
      .click();
    await page.waitForTimeout(700);
  };
  const scroll = async (distance) => {
    await page.mouse.move(760, 400);
    for (let i = 0; i < 20; i++) {
      await page.mouse.wheel(0, distance / 20);
      await page.waitForTimeout(40);
    }
  };

  await caption('Consilium: a personal health record with AI specialists', 4);
  await open(page);
  await page.waitForSelector('.demo-band');
  await caption('The demo patient is fictional, and the demo is read-only', 5);
  await caption('Code, not a model, works out what changed', 4);
  await scroll(500);

  await go('Documents');
  await caption('19 generated documents: PDFs and phone photos', 4);
  await page.getByRole('link', { name: /Zárójelentés: kézt/ }).click();
  await page.locator('canvas').first().waitFor();
  await caption('The original next to a summary in plain words', 5);

  await go('Lab trends');
  await caption('Values from different laboratories on one trend line', 6);

  await go('Consultation');
  await caption('Ask the consilium (answers here were recorded beforehand)', 4);
  await page.getByRole('button', { name: /Why might I be tired/ }).click();
  await caption('A router picks specialists; they read in parallel', 1);
  const questions = page.getByRole('heading', {
    name: 'Questions for your doctor',
  });
  await questions.waitFor({ timeout: 90_000 });
  await caption('Every claim about the data links to its source page', 5);
  await page
    .locator('hh-answer hh-citation')
    .first()
    .locator('button, a')
    .click();
  await page.getByRole('dialog').waitFor();
  await caption('The quote, opened at its page', 6);
  await page.keyboard.press('Escape');
  await questions.scrollIntoViewIfNeeded();
  await caption('It informs; it never diagnoses or changes a medicine', 5);

  await go('Measurements');
  await caption('Home readings from the phone, with their averages', 5);
  await go('Visit summary');
  await caption('One page to take to the doctor, also as PDF', 5);
  await caption('Angular · NestJS · PostgreSQL + pgvector · Gemini', 4);
  const file = await page.video().path();
  await context.close();
  // Chromium records at a high bitrate; VP9 makes it about a fifth of that.
  const ffmpeg = process.env.FFMPEG;
  if (ffmpeg) {
    const small = join(dir, 'small.webm');
    const args = '-c:v libvpx-vp9 -b:v 0 -crf 36 -cpu-used 4 -row-mt 1';
    execFileSync(ffmpeg, [
      ...['-y', '-loglevel', 'error', '-i', file],
      ...args.split(' '),
      small,
    ]);
    await copyFile(small, `${OUT}/demo.webm`);
  } else {
    await copyFile(file, `${OUT}/demo.webm`);
  }
}

try {
  if (what !== 'video') await shots();
  if (what !== 'shots') await video();
} finally {
  await browser.close();
}
