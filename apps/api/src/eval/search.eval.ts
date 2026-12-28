import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AI_CONSENT_VERSION } from '@consilium/shared';
import { eq, sql } from 'drizzle-orm';
import { ConfigModule } from '../config/config.module';
import { DatabaseModule, DB, type Database } from '../db/database.module';
import { documentPages, documents, users } from '../db/schema';
import { DocumentIndexer } from '../ingestion/document-indexer';
import { IngestionModule } from '../ingestion/ingestion.module';
import { SearchModule } from '../modules/search/search.module';
import { SearchService } from '../modules/search/search.service';
import { EmbeddingModule } from '../providers/embedding/embedding.module';
import { EmbeddingService } from '../providers/embedding/embedding.service';
import { LlmModule } from '../providers/llm/llm.module';
import { QueueModule } from '../providers/queue/queue.module';
import { StorageModule } from '../providers/storage/storage.module';
import { CASES, DOCUMENTS } from './search-cases';

/**
 * Search quality check (`pnpm eval:search`): indexes fictional documents for
 * a temporary user, asks fictional questions and prints where the right
 * document came. Uses the configured embedding provider and local database;
 * the user and everything indexed is deleted at the end.
 */
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    StorageModule,
    QueueModule,
    LlmModule,
    EmbeddingModule,
    IngestionModule,
    SearchModule,
  ],
})
class EvalModule {}

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
process.env['WORKER_MODE'] = 'off';

async function main(): Promise<boolean> {
  const app = await NestFactory.createApplicationContext(EvalModule, {
    logger: ['error', 'warn'],
  });
  const db = app.get<Database>(DB);
  const search = app.get(SearchService);
  const indexer = app.get(DocumentIndexer);
  const embeddings = app.get(EmbeddingService);
  const userId = randomUUID();
  const keys = new Map<string, string>();
  let failed = 0;
  try {
    await db.insert(users).values({
      id: userId,
      email: `eval-${userId}@example.invalid`,
      passwordHash: '!',
      aiConsentAt: new Date(),
      aiConsentProvider: embeddings.providerId,
      aiConsentVersion: AI_CONSENT_VERSION,
    });
    for (const { key, pages, ...document } of DOCUMENTS) {
      const documentId = randomUUID();
      keys.set(documentId, key);
      await db.insert(documents).values({
        ...document,
        id: documentId,
        userId,
        originalName: `${key}.pdf`,
        status: 'ready',
        storageKey: 'eval',
        mime: 'application/pdf',
        sizeBytes: 0,
        sha256: key,
      });
      await db
        .insert(documentPages)
        .values(
          pages.map((text, i) => ({ userId, documentId, pageNo: i + 1, text })),
        );
    }
    await Promise.all(
      [...keys.keys()].map((documentId) =>
        indexer.complete({ userId, documentId }),
      ),
    );

    console.log(`provider ${embeddings.providerId}, model ${embeddings.model}`);
    for (const testCase of CASES) {
      const { mode, items } = await search.search(userId, { q: testCase.q });
      const found = items.map((i) => `${keys.get(i.documentId)}:${i.page}`);
      const top = items[0];
      const ok = testCase.expect.length
        ? top !== undefined &&
          testCase.expect.includes(keys.get(top.documentId) ?? '') &&
          (testCase.page === undefined || top.page === testCase.page)
        : items.length === 0;
      failed += ok ? 0 : 1;
      const vector = await embeddings.query(userId, testCase.q);
      const near = await db.execute<{ id: string; s: number }>(sql`
        select document_id as id,
          max(1 - (embedding <=> ${JSON.stringify(vector)}::vector)) as s
        from document_chunks where user_id = ${userId}
        group by document_id order by s desc limit 3
      `);
      const similar = near.rows
        .map((r) => `${keys.get(r.id)} ${r.s.toFixed(3)}`)
        .join(', ');
      console.log(
        `${ok ? 'ok  ' : 'MISS'} [${testCase.kind}] ${testCase.q}\n       ${mode}: ${found.join(', ') || '-'}\n       similarity: ${similar}`,
      );
    }
    console.log(`${CASES.length - failed}/${CASES.length} passed`);
  } finally {
    await db.delete(users).where(eq(users.id, userId));
    await app.close();
  }
  return failed === 0;
}

void main().then(
  (ok) => process.exit(ok ? 0 : 1),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
