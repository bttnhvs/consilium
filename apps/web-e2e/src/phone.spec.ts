import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

const ROOT = join(__dirname, '../../..');

/**
 * Opens the web app as the Android app does: with Capacitor's own bridge
 * script, and a fictional Health Connect behind it.
 */
async function asPhoneApp(page: Page): Promise<void> {
  const method = (name: string) => ({ name, rtype: 'promise' });
  await page.addInitScript(
    (headers) => {
      const at = (minutesAgo: number) =>
        new Date(Date.now() - minutesAgo * 60_000).toISOString();
      const omron = {
        sourceId: 'com.omronhealthcare.omronconnect',
        sourceName: 'com.omronhealthcare.omronconnect',
      };
      const samples: Record<string, unknown[]> = {
        bloodPressure: [
          {
            ...omron,
            value: 121,
            systolic: 121,
            diastolic: 78,
            startDate: at(90),
            platformId: 'bp-1',
          },
        ],
        heartRate: [
          { ...omron, value: 66, startDate: at(90), platformId: 'hr-1' },
        ],
        weight: [
          {
            value: 63.4,
            startDate: at(120),
            platformId: 'w-1',
            sourceId: 'com.xiaomi.hm.health',
          },
        ],
        bodyFat: [],
        sleep: [
          {
            value: 450,
            startDate: at(600),
            endDate: at(150),
            platformId: 's-1',
            sourceId: 'com.sec.android.app.shealth',
            stages: [{ stage: 'awake', durationMinutes: 20 }],
          },
        ],
      };
      const state = {
        ask: ['bloodPressure', 'heartRate', 'weight', 'sleep', 'steps'],
        steps: 4200,
        granted: (sessionStorage.getItem('granted') ?? '')
          .split(',')
          .filter(Boolean),
        samples,
      };
      const answer = (call: {
        methodName: string;
        options: { dataType: string; endDate: string };
      }) => {
        switch (call.methodName) {
          case 'isAvailable':
            return { available: true };
          case 'requestAuthorization':
            state.granted = state.ask;
            sessionStorage.setItem('granted', state.granted.join());
            return { readAuthorized: state.granted };
          case 'checkAuthorization':
            return { readAuthorized: state.granted };
          case 'readSamples':
            return { samples: state.samples[call.options.dataType] };
          case 'queryAggregated':
            // Only today: that day ends now, the others at midnight.
            return {
              samples:
                Date.now() - Date.parse(call.options.endDate) < 60_000
                  ? [{ value: state.steps }]
                  : [],
            };
          default:
            return {};
        }
      };
      Object.assign(window, {
        phone: state,
        Capacitor: { PluginHeaders: headers },
        androidBridge: {
          postMessage: (json: string) => {
            const call = JSON.parse(json);
            if (!call.callbackId) return;
            setTimeout(() =>
              (
                window as unknown as {
                  Capacitor: { fromNative(result: unknown): void };
                }
              ).Capacitor.fromNative({
                ...call,
                success: true,
                save: call.methodName === 'addListener',
                data: answer(call),
              }),
            );
          },
        },
      });
    },
    [
      {
        name: 'Health',
        methods: [
          'isAvailable',
          'requestAuthorization',
          'checkAuthorization',
          'readSamples',
          'queryAggregated',
          'openHealthConnectSettings',
        ].map(method),
      },
      {
        name: 'App',
        methods: [
          { name: 'addListener' },
          { name: 'removeListener' },
          method('minimizeApp'),
        ],
      },
    ],
  );
  await page.addInitScript({
    path: join(
      ROOT,
      'node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js',
    ),
  });
}

test('the phone is connected once, then readings arrive on opening', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await asPhoneApp(page);
  await register(page, uniqueEmail());
  await page.goto('/devices');
  await expect(
    page.getByRole('heading', { name: 'Kösd össze a telefonoddal' }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Mi történik a méréseimmel?' })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Mi történik a méréseimmel?' }),
  ).toContainText('A Health Connectbe nem írunk');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Engedélyek megadása' }).click();
  await expect(page.getByText('Összekötve', { exact: true })).toBeVisible();
  const row = (name: string) =>
    page.getByRole('listitem').filter({ hasText: name });
  await expect(row('Vérnyomás')).toContainText('OMRON connect');
  await expect(row('Testsúly')).toContainText('Zepp Life');
  await expect(row('Testzsír')).toContainText('Nincs engedély');

  await page.getByRole('button', { name: 'Szinkronizálás' }).click();
  await expect(page.getByText('Nincs új mérés.')).toBeVisible();

  // A new reading in Health Connect: opening the app is enough.
  await page.addInitScript(() => {
    const { samples } = (
      window as unknown as { phone: { samples: Record<string, unknown[]> } }
    ).phone;
    samples['bloodPressure']?.push({
      value: 133,
      systolic: 133,
      diastolic: 84,
      startDate: new Date(Date.now() - 60_000).toISOString(),
      platformId: 'bp-2',
      sourceId: 'com.omronhealthcare.omronconnect',
    });
  });
  await page.goto('/measurements?kind=blood_pressure');
  const readings = page.getByRole('region', { name: 'Legutóbbi mérések' });
  await expect(readings.getByRole('listitem')).toHaveCount(2);
  await expect(readings).toContainText('133/84');
  await expect(readings).toContainText('121/78');
  await expect(readings).toContainText('pulzus 66');

  // 20 of the 450 minutes were spent awake.
  await page.getByRole('button', { name: 'Alvás' }).click();
  await expect(readings).toContainText('7 ó 10 p');
  await expect(readings).toContainText('Samsung Health');

  // The steps of today grow; they do not become a second reading.
  await page.addInitScript(() => {
    (window as unknown as { phone: { steps: number } }).phone.steps = 5100;
  });
  await page.goto('/measurements?kind=steps');
  await expect(readings.getByRole('listitem')).toHaveCount(1);
  await expect(readings).toContainText(/5\s?100\s*lépés\s*eddig/);
});

test('a permission taken back is said, and disconnecting stops the sync', async ({
  page,
}) => {
  await asPhoneApp(page);
  await register(page, uniqueEmail());
  await page.goto('/devices');
  await page.getByRole('button', { name: 'Engedélyek megadása' }).click();
  await expect(page.getByText('Összekötve', { exact: true })).toBeVisible();

  await page.evaluate(() => sessionStorage.removeItem('granted'));
  await page.goto('/measurements?kind=weight');
  await expect(
    page.getByText('A telefonod most nem adja át a méréseidet'),
  ).toBeVisible();
  await expect(page.getByText('63,4').first()).toBeVisible();

  await page.goto('/devices');
  await page.getByRole('button', { name: 'Leválasztás' }).click();
  await page
    .getByRole('dialog', { name: 'Leválasztod a telefonodat?' })
    .getByRole('button', { name: 'Leválasztás' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Kösd össze a telefonoddal' }),
  ).toBeVisible();
});

test('a sync that was still running cannot undo a disconnect', async ({
  page,
}) => {
  await register(page, uniqueEmail());
  const statuses = await page.evaluate(async () => {
    const send = async (connect?: boolean) => {
      const response = await fetch('/api/v1/measurements/batch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ readings: [], connect }),
      });
      return response.status;
    };
    return [await send(), await send(true), await send()];
  });
  expect(statuses).toEqual([409, 200, 200]);
});

test('Health Connect shows the same privacy text as the app', () => {
  for (const locale of ['hu', 'en']) {
    const texts = JSON.parse(
      readFileSync(join(ROOT, `apps/web/public/i18n/${locale}.json`), 'utf8'),
    ).devices.privacyPage;
    const html = readFileSync(
      join(ROOT, `apps/web/shell/privacy-${locale}.html`),
      'utf8',
    ).replace(/\s+/g, ' ');
    const { title, ...parts } = texts;
    expect(html).toContain(title);
    for (const part of Object.values<{ title: string; text: string }>(parts)) {
      expect(html).toContain(part.title);
      expect(html).toContain(part.text);
    }
  }
});
