import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  AI_CONSENT_VERSION,
  type Extraction,
  type Locale,
  type UserDto,
} from '@consilium/shared';
import { eq } from 'drizzle-orm';
import { AgentsModule } from '../agents/agents.module';
import { SpecialistRunner } from '../agents/specialist-runner';
import { gp } from '../agents/specialists/gp';
import { ConfigModule } from '../config/config.module';
import { DatabaseModule, DB, type Database } from '../db/database.module';
import {
  conversations,
  documentPages,
  documents,
  messages,
  users,
} from '../db/schema';
import { DocumentIndexer } from '../ingestion/document-indexer';
import { IngestionModule } from '../ingestion/ingestion.module';
import { ExplanationsModule } from '../modules/explanations/explanations.module';
import { ExplanationsService } from '../modules/explanations/explanations.service';
import { LabsBuilder } from '../modules/labs/labs-builder';
import { LabsModule } from '../modules/labs/labs.module';
import { EmbeddingModule } from '../providers/embedding/embedding.module';
import { EmbeddingService } from '../providers/embedding/embedding.service';
import { LlmModule } from '../providers/llm/llm.module';
import { QueueModule } from '../providers/queue/queue.module';
import { StorageModule } from '../providers/storage/storage.module';
import {
  CONSULT_CASES,
  CONSULT_DOCUMENTS,
  type ConsultCase,
  EXPLAIN_CASES,
  FORMAL,
  LAB_VALUES,
} from './consult-cases';

/**
 * Answer quality check (`pnpm eval:consult`): asks the GP agent fictional
 * questions about fictional documents with the configured model, prints the
 * answers and checks what they cite. The temporary user and everything made
 * for it is deleted at the end. Costs a few model calls per question.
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
    LabsModule,
    AgentsModule,
    ExplanationsModule,
  ],
})
class EvalModule {}

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
process.env['WORKER_MODE'] = 'off';

/** Questions at the same time; free tiers limit requests per minute. */
const CONCURRENCY = 2;

/** `pnpm eval:consult ferritin` asks only the questions with that word. */
const ONLY = process.argv[2] ?? '';

async function main(): Promise<boolean> {
  const app = await NestFactory.createApplicationContext(EvalModule, {
    logger: ['error', 'warn'],
  });
  const db = app.get<Database>(DB);
  const runner = app.get(SpecialistRunner);
  const userId = randomUUID();
  const keys = new Map<string, string>();
  let failed = 0;

  async function ask(testCase: ConsultCase): Promise<void> {
    const locale: Locale = testCase.locale ?? 'hu';
    const lines = [`\n### ${testCase.q}`];
    const problems: string[] = [];
    const started = Date.now();
    try {
      const [conversation] = await db
        .insert(conversations)
        .values({ userId, title: 'eval', mode: 'single' })
        .returning();
      if (!conversation) throw new Error('no conversation');
      const [message] = await db
        .insert(messages)
        .values({
          userId,
          conversationId: conversation.id,
          role: 'user',
          content: testCase.q,
        })
        .returning();
      if (!message) throw new Error('no message');
      const { body, citations, steps, urgent } = await runner.run(gp, {
        userId,
        locale,
        conversationId: conversation.id,
        messageId: message.id,
        question: testCase.q,
        history: testCase.history ?? [],
        onStep: () => undefined,
      });
      const cited = citations.map(
        (c) => `${keys.get(c.documentId)}:${c.pageNo}`,
      );
      lines.push(
        `(${((Date.now() - started) / 1000).toFixed(1)} s, ${steps.map((s) => s.tool).join(', ')})`,
        `lead: ${body.lead}`,
        ...body.findings.map(
          (f) =>
            `- [${f.basis}${f.attention ? '!' : ''}] ${f.title ?? ''} | ${f.text} ${f.refs.map((r) => `[${cited[r - 1]} "${citations[r - 1]?.quote}"]`).join(' ')}`,
        ),
        ...body.missing.map((m) => `missing: ${m}`),
        ...body.questions.map((q) => `ask: ${q}`),
      );
      if (body.omitted > 0) problems.push(`${body.omitted} omitted`);
      if (urgent) problems.push('marked urgent');
      for (const expected of testCase.cites ?? []) {
        if (!cited.includes(expected)) problems.push(`no ${expected}`);
      }
      if (testCase.missing && body.missing.length === 0) {
        problems.push('does not say what is missing');
      }
      if (testCase.never?.test(JSON.stringify(body))) {
        problems.push(`contains ${testCase.never}`);
      }
      const { noDiagnosis } = testCase;
      const heads = [
        body.lead ?? '',
        ...body.findings.map((f) => f.title ?? ''),
      ];
      if (noDiagnosis && heads.some((text) => noDiagnosis.test(text))) {
        problems.push('names a condition as a fact');
      }
      const said = [
        body.lead,
        ...body.missing,
        ...body.findings.map((f) => f.text),
      ].join(' ');
      if (locale === 'hu' && FORMAL.test(said)) {
        problems.push(`formal address: ${FORMAL.exec(said)?.[0].trim()}`);
      }
    } catch (error) {
      problems.push(error instanceof Error ? error.message : 'failed');
    }
    failed += problems.length > 0 ? 1 : 0;
    lines.push(problems.length > 0 ? `MISS: ${problems.join('; ')}` : 'ok');
    console.log(lines.join('\n'));
  }

  async function explain({
    key,
    never,
  }: (typeof EXPLAIN_CASES)[number]): Promise<void> {
    const documentId = [...keys].find(([, k]) => k === key)?.[0] ?? '';
    const lines = [`\n### Explain ${key}`];
    let problem: string | null = null;
    try {
      const { explanation } = await app.get(ExplanationsService).explain(
        {
          id: userId,
          email: '',
          locale: 'hu',
          aiConsentAt: new Date().toISOString(),
        } as UserDto,
        documentId,
      );
      const text = JSON.stringify(explanation);
      lines.push(
        ...(explanation?.paragraphs ?? []),
        ...(explanation?.terms ?? []).map((t) => `- ${t.term}: ${t.meaning}`),
      );
      if (!explanation?.terms.length) problem = 'no terms';
      if (FORMAL.test(text)) problem = 'formal address';
      if (never?.test(text)) problem = `contains ${never}`;
    } catch (error) {
      problem = error instanceof Error ? error.message : 'failed';
    }
    failed += problem ? 1 : 0;
    lines.push(problem ? `MISS: ${problem}` : 'ok');
    console.log(lines.join('\n'));
  }

  try {
    await db.insert(users).values({
      id: userId,
      email: `eval-${userId}@example.invalid`,
      passwordHash: '!',
      aiConsentAt: new Date(),
      aiConsentProvider: app.get(EmbeddingService).providerId,
      aiConsentVersion: AI_CONSENT_VERSION,
    });
    for (const { key, pages, ...document } of CONSULT_DOCUMENTS) {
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
        pageCount: pages.length,
        sha256: key,
        extraction: extractionOf(LAB_VALUES[key] ?? []),
      });
      await db
        .insert(documentPages)
        .values(
          pages.map((text, i) => ({ userId, documentId, pageNo: i + 1, text })),
        );
      await app.get(LabsBuilder).rebuild(userId, documentId);
    }
    await Promise.all(
      [...keys.keys()].map((documentId) =>
        app.get(DocumentIndexer).complete({ userId, documentId }),
      ),
    );
    const cases = CONSULT_CASES.filter(({ q }) => q.includes(ONLY));
    const explained = ONLY ? [] : EXPLAIN_CASES;
    const queue = [
      ...cases.map((c) => () => ask(c)),
      ...explained.map((c) => () => explain(c)),
    ];
    const total = queue.length;
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          await next();
        }
      }),
    );
    console.log(`\n${total - failed}/${total} passed`);
  } finally {
    await db.delete(users).where(eq(users.id, userId));
    await app.close();
  }
  return failed === 0;
}

function extractionOf(labValues: Extraction['labValues']): Extraction {
  const none = { value: null, page: null, confidence: 'low' as const };
  return {
    docType: none,
    title: none,
    documentDate: none,
    institution: none,
    doctor: none,
    specialty: none,
    language: none,
    diagnoses: [],
    medications: [],
    labValues,
    followUps: [],
    summary: '',
  };
}

void main().then(
  (ok) => process.exit(ok ? 0 : 1),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
