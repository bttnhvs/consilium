import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigModule } from '../config/config.module';
import { DatabaseModule } from '../db/database.module';
import { EmbeddingModule } from '../providers/embedding/embedding.module';
import { LlmModule } from '../providers/llm/llm.module';
import { QueueModule } from '../providers/queue/queue.module';
import { StorageModule } from '../providers/storage/storage.module';
import { DemoModule } from './demo.module';
import { DemoSeeder } from './demo-seeder';
import { renderFiles } from './render-files';

/**
 * `pnpm db:seed:demo` puts the demo patient into the local database.
 * `pnpm demo:files` draws its PDFs and photos again, after a change.
 */
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    StorageModule,
    QueueModule,
    LlmModule,
    EmbeddingModule,
    DemoModule,
  ],
})
class SeedModule {}

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
process.env['WORKER_MODE'] = 'off';

async function main(): Promise<void> {
  if (process.argv[2] === 'files') {
    const count = await renderFiles(
      join(process.cwd(), 'apps/api/src/assets/demo'),
    );
    console.log(`${count} files written`);
    return;
  }
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['error', 'warn', 'log'],
  });
  const seeder = app.get(DemoSeeder);
  await seeder.copyFiles();
  await seeder.seed();
  await app.close();
}

void main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
