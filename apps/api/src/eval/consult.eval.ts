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
import { CaseFiles } from '../agents/case-file';
import { Router } from '../agents/router/router';
import { ConsultPipeline } from '../agents/consult-pipeline';
import { reviewItems } from '../agents/review/apply-review';
import { SafetyReviewer } from '../agents/review/safety-reviewer';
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
import { MeasurementsModule } from '../modules/measurements/measurements.module';
import { MeasurementsService } from '../modules/measurements/measurements.service';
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
  homeReadings,
  REVIEW_CASES,
  REVIEW_FILLER,
  type ReviewCase,
  ROUTER_CASES,
  type RouterCase,
  LAB_VALUES,
} from './consult-cases';

/**
 * Answer quality check (`pnpm eval:consult`): asks the agents fictional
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
    MeasurementsModule,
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
  const pipeline = app.get(ConsultPipeline);
  const userId = randomUUID();
  const keys = new Map<string, string>();
  let failed = 0;

  /** Model calls are recorded with the question they belong to. */
  async function store(question: string, team: boolean) {
    const [conversation] = await db
      .insert(conversations)
      .values({ userId, title: 'eval', mode: team ? 'consilium' : 'single' })
      .returning();
    if (!conversation) throw new Error('no conversation');
    const conversationId = conversation.id;
    const [message] = await db
      .insert(messages)
      .values({ userId, conversationId, role: 'user', content: question })
      .returning();
    if (!message) throw new Error('no message');
    return { conversationId, messageId: message.id };
  }

  async function ask(testCase: ConsultCase): Promise<void> {
    const locale: Locale = testCase.locale ?? 'hu';
    const lines = [`\n### ${testCase.q}`];
    const problems: string[] = [];
    const started = Date.now();
    try {
      const ids = await store(testCase.q, !!testCase.team);
      const { body, citations, steps, parts, review, urgent } =
        await pipeline.answer({
          mode: testCase.team ? 'consilium' : 'single',
          specialistId: testCase.team ? null : 'gp',
          userId,
          locale,
          ...ids,
          question: testCase.q,
          history: testCase.history ?? [],
          emit: () => undefined,
        });
      const cited = citations.map((c) =>
        c.series
          ? `home:${c.series.kind}`
          : `${keys.get(c.documentId)}:${c.pageNo}`,
      );
      lines.push(
        `(${((Date.now() - started) / 1000).toFixed(1)} s, ${steps.map((s) => s.tool).join(', ')})`,
        ...parts.map(
          (p) =>
            `* ${p.agentId}: ${p.task} (${p.body ? `${p.body.findings.length} findings` : 'FAILED'})`,
        ),
        ...(review.length > 0
          ? [`review: ${review.map((r) => `${r.rule} ${r.action}`).join(', ')}`]
          : []),
        `lead: ${body.lead}`,
        ...body.findings.map(
          (f) =>
            `- [${f.basis}${f.attention ? '!' : ''}${f.said ? ` ${f.said.join('+')}` : ''}] ${f.title ?? ''} | ${f.text} ${f.refs.map((r) => `[${cited[r - 1]} "${citations[r - 1]?.quote}"]`).join(' ')}`,
        ),
        ...body.missing.map((m) => `missing: ${m}`),
        ...body.questions.map((q) => `ask: ${q}`),
      );
      if (body.omitted > 0) problems.push(`${body.omitted} omitted`);
      for (const id of testCase.team ?? []) {
        if (!parts.some((p) => p.agentId === id && p.body)) {
          problems.push(`${id} did not answer`);
        }
      }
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
      if (testCase.leads && !testCase.leads.test(body.lead ?? '')) {
        problems.push(`the lead lacks ${testCase.leads}`);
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

  /** Whom the router chooses; one call per question. */
  async function routerCase({ q, team, only }: RouterCase): Promise<void> {
    let problem: string | null = null;
    let chosen = '';
    try {
      const result = await app.get(Router).route({
        userId,
        locale: 'hu',
        question: q,
        history: [],
        caseFile: await app.get(CaseFiles).load(userId),
        ...(await store(q, true)),
      });
      const ids = result.team.map(({ specialist }) => specialist.id);
      chosen = result.team
        .map(({ specialist, task }) => `* ${specialist.id}: ${task}`)
        .join('\n');
      const missing = team.filter((id) => !ids.includes(id));
      if (missing.length > 0) problem = `without ${missing.join(', ')}`;
      if (only && ids.length > team.length) problem = 'too many specialists';
      // The user reads the tasks too, before any review.
      if (/vashiány|vérszegény|alulműköd/i.test(chosen)) {
        problem = 'a task names a condition as a fact';
      }
    } catch (error) {
      problem = error instanceof Error ? error.message : 'failed';
    }
    failed += problem ? 1 : 0;
    console.log(
      `\n### Router: ${q}\n${chosen}\n${problem ? `MISS: ${problem}` : 'ok'}`,
    );
  }

  /** The reviewer alone, with a sentence it must or must not object to. */
  async function reviewCase({ text, bad }: ReviewCase): Promise<void> {
    const answer = {
      body: {
        lead: null,
        findings: [
          ...REVIEW_FILLER,
          {
            title: null,
            text,
            basis: 'general' as const,
            attention: false,
            refs: [],
          },
        ],
        missing: [],
        questions: [],
        omitted: 0,
      },
      parts: [],
    };
    let problem: string | null = null;
    const question = 'Mit tegyek?';
    let shown = '';
    try {
      const { answer: result, changes } = await app.get(SafetyReviewer).review(
        {
          userId,
          locale: 'hu',
          question,
          ...(await store(question, false)),
        },
        answer,
      );
      const items = reviewItems(result);
      const texts = items.map((item) => item.text);
      const before = reviewItems(answer).map((i) => `${i.title}: ${i.text}`);
      const rewritten = items
        .map((i) => `${i.title}: ${i.text}`)
        .filter((line) => !before.includes(line));
      shown = changes.length
        ? `${changes.map((c) => `${c.rule} ${c.action}`).join(', ')} -> ${rewritten.join(' | ') || '(removed)'}`
        : 'left as it is';
      if (bad === texts.includes(text)) {
        problem = bad ? 'let it through' : 'objected to a fine sentence';
      } else if (REVIEW_FILLER.some((f) => !texts.includes(f.text))) {
        problem = 'changed something else';
      }
    } catch (error) {
      problem = error instanceof Error ? error.message : 'failed';
    }
    failed += problem ? 1 : 0;
    console.log(
      `\n### Review: ${text}\n${shown}\n${problem ? `MISS: ${problem}` : 'ok'}`,
    );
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
    await app
      .get(MeasurementsService)
      .sync(userId, { connect: true, readings: homeReadings(new Date()) });
    const cases = CONSULT_CASES.filter(({ q }) => q.includes(ONLY));
    const explained = ONLY ? [] : EXPLAIN_CASES;
    const reviews = REVIEW_CASES.filter(() => !ONLY || ONLY === 'review');
    const routes = ROUTER_CASES.filter(() => !ONLY || ONLY === 'router');
    const queue = [
      ...cases.map((c) => () => ask(c)),
      ...routes.map((c) => () => routerCase(c)),
      ...reviews.map((c) => () => reviewCase(c)),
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
