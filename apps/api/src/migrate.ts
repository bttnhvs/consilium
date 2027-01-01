import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';

/**
 * Brings the database up to date in the release, which has no drizzle-kit.
 * Applied migrations are skipped, so it is safe to run at every start.
 */
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function main(): Promise<void> {
  const client = new Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    await migrate(drizzle({ client }), {
      migrationsFolder: join(__dirname, 'migrations'),
      // Where drizzle-kit keeps them too (drizzle.config.ts).
      migrationsSchema: 'public',
    });
  } finally {
    await client.end();
  }
}

void main().then(
  () => console.log('Database is up to date'),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Migration failed');
    process.exit(1);
  },
);
