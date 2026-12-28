import { workspaceRoot } from '@nx/devkit';
import { nxE2EPreset } from '@nx/playwright/preset';
import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end flows against the real API and database.
 *
 * - Default: starts `nx run web:serve:e2e` (the production web build plus
 *   the API; the development build is 24 MB heavier and too slow for the
 *   timeouts) unless something already runs on the port. Needs Postgres from docker compose, migrated.
 * - E2E_EXTERNAL_SERVER=1: never start servers; test the ones already
 *   running (used by `pnpm e2e:docker`).
 * - E2E_HOST_RESOLVER_RULES: passed to Chromium, so a browser inside the
 *   Playwright container can reach the host while still calling it
 *   "localhost" (cookies and the CSRF origin check stay the same).
 */
const baseURL = process.env['BASE_URL'] ?? 'http://localhost:4320';
const externalServer = process.env['E2E_EXTERNAL_SERVER'] === '1';
const resolverRules = process.env['E2E_HOST_RESOLVER_RULES'];

export default defineConfig({
  ...nxE2EPreset(import.meta.dirname, { testDir: './src' }),
  fullyParallel: true,
  workers: process.env['CI'] ? 2 : undefined,
  use: {
    baseURL,
    locale: 'hu-HU',
    trace: 'on-first-retry',
    launchOptions: resolverRules
      ? { args: [`--host-resolver-rules=${resolverRules}`] }
      : {},
  },
  webServer: externalServer
    ? undefined
    : {
        command: 'pnpm exec nx run web:serve:e2e',
        url: baseURL,
        reuseExistingServer: !process.env['CI'],
        cwd: workspaceRoot,
        timeout: 180_000,
      },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
