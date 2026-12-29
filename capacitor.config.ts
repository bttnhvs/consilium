import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The Android app is a native frame around the web app: it opens the running
 * Consilium server and adds Health Connect. The page and the API share one
 * origin, so the session cookie, the CSRF check and SSE work as in a browser.
 *
 * In development the phone reaches this machine through `adb reverse`, so
 * nothing listens on the network. A deployed server is set with
 * CAPACITOR_SERVER_URL=https://… when running `pnpm android:sync`.
 */
const LOCAL = 'http://localhost:4320';

/** The page opened here can reach Health Connect: only a bare https origin. */
function serverUrl(): string {
  const url = process.env['CAPACITOR_SERVER_URL'] ?? LOCAL;
  if (url === LOCAL) return url;
  if (new URL(url).origin !== url || !url.startsWith('https://')) {
    throw new Error('CAPACITOR_SERVER_URL must look like https://example.com');
  }
  return url;
}

const config: CapacitorConfig = {
  appId: 'app.consilium.health',
  appName: 'Consilium',
  // Only the pages needed without a server: no connection, privacy.
  webDir: 'apps/web/shell',
  android: { path: 'apps/web/android' },
  // Plugin calls carry readings: never write them to the device log.
  loggingBehavior: 'none',
  // Not used, so not offered to the page either.
  plugins: {
    CapacitorHttp: { disabled: true },
    CapacitorCookies: { disabled: true },
  },
  server: {
    url: serverUrl(),
    errorPath: 'index.html',
  },
};

export default config;
