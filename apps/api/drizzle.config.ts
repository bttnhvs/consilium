import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// drizzle-kit runs from the workspace root (pnpm db:* scripts).
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const url = process.env['DATABASE_URL'];
if (!url) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env.');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './apps/api/src/db/schema/index.ts',
  out: './apps/api/src/db/migrations',
  dbCredentials: { url },
  migrations: { table: '__drizzle_migrations', schema: 'public' },
  strict: true,
  verbose: true,
});
