import { existsSync } from 'node:fs';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './db/database.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { LoggingModule } from './logging/logging.module';
import { EmbeddingModule } from './providers/embedding/embedding.module';
import { LlmModule } from './providers/llm/llm.module';
import { QueueModule } from './providers/queue/queue.module';
import { StorageModule } from './providers/storage/storage.module';

/**
 * Second entry point of the same codebase: background jobs only, no HTTP.
 * Run it when the API is started with WORKER_MODE=off (production);
 * locally the API runs the worker inline.
 */
@Module({
  imports: [
    ConfigModule,
    LoggingModule,
    DatabaseModule,
    StorageModule,
    QueueModule,
    LlmModule,
    EmbeddingModule,
    IngestionModule,
  ],
})
class WorkerModule {}

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.get(Logger).log('Worker started');
}

void bootstrap();
