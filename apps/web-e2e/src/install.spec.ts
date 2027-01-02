import { expect, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

test('without a connection our own page shows, and no data is kept', async ({
  page,
  context,
}) => {
  await register(page, uniqueEmail());
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto('/measurements');
  await page.goto('/profile');

  const kept = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) urls.push(request.url);
    }
    return urls.map((url) => new URL(url).pathname).sort();
  });
  expect(kept).toEqual(['/offline-en.html', '/offline-hu.html']);

  await context.setOffline(true);
  await page.goto('/measurements');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Nincs kapcsolat',
  );
  await context.setOffline(false);
  await page.getByRole('link', { name: 'Újra' }).click();
  await expect(page).toHaveURL('/measurements');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mérések');
});

test('the browser finds nothing wrong with installing', async ({
  page,
  context,
}) => {
  await page.goto('/login');
  const devtools = await context.newCDPSession(page);
  const { errors } = await devtools.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  const { installabilityErrors } = await devtools.send(
    'Page.getInstallabilityErrors',
  );
  // The test browser is a private window, which never installs anything.
  expect(
    installabilityErrors
      .map((error) => error.errorId)
      .filter((id) => id !== 'in-incognito'),
  ).toEqual([]);
});

test('settings: the install button follows the offer of the browser', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/settings');
  const card = page.getByRole('region', { name: 'Consilium a készülékeden' });
  await expect(card).toBeVisible();

  await page.evaluate(() =>
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt'), {
        prompt: () => Promise.resolve({ outcome: 'accepted' }),
      }),
    ),
  );
  await card.getByRole('button', { name: 'Telepítés' }).click();
  await expect(page.getByText('A Consilium telepítve.')).toBeVisible();
  await expect(card).toBeHidden();
});
