import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  AI_CONSENT_VERSION,
  type ConsultEvent,
  type ConsultMode,
  locales,
  type UserDto,
} from '@consilium/shared';
import { and, eq } from 'drizzle-orm';
import { AppModule } from '../app/app.module';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { DB, type Database } from '../db/database.module';
import { documents, users } from '../db/schema';
import { DocumentIndexer } from '../ingestion/document-indexer';
import { toUserDto } from '../modules/auth/auth.service';
import { ConversationsService } from '../modules/conversations/conversations.service';
import { ExplanationsService } from '../modules/explanations/explanations.service';
import { demoId, demoUserId } from './demo-ids';
import { DemoSeeder } from './demo-seeder';
import { DEMO_DOCUMENTS } from './documents';
import { DEMO_QUESTIONS } from './questions';
import {
  readRecordings,
  type RecordedAnswers,
  type Recording,
  RECORDINGS_FILE,
} from './recordings';

/**
 * `pnpm demo:record`: has the configured model answer the demo's questions
 * about the demo patient, and stores what a visitor will see replayed. Only
 * what is missing is recorded, so it can be stopped and started again;
 * `pnpm demo:record hu:labs` does one anew.
 */
@Module({ imports: [AppModule] })
class RecordModule {}

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
Object.assign(process.env, {
  DEMO_MODE: 'record',
  WORKER_MODE: 'off',
  DAILY_QUESTION_LIMIT: '1000',
});

const FOLDER = join(process.cwd(), 'apps/api/src/assets/demo');
/** "hu": what is missing in Hungarian. "hu:labs": that one again. */
const ARGS = process.argv.slice(2);
const LOCALES = locales.filter(
  (locale) =>
    ARGS.length === 0 || ARGS.some((arg) => arg.split(':')[0] === locale),
);
const wanted = (locale: string, id: string, known: boolean) =>
  ARGS.some((arg) => arg.includes(':'))
    ? ARGS.includes(`${locale}:${id}`)
    : !known;

async function main(): Promise<number> {
  const app = await NestFactory.createApplicationContext(RecordModule, {
    logger: ['error', 'warn'],
  });
  const db = app.get<Database>(DB);
  const config = app.get<AppConfig>(APP_CONFIG);
  const conversations = app.get(ConversationsService);
  const seeder = app.get(DemoSeeder);
  const recorded = readRecordings(FOLDER);
  /** Reads first: the other language may be recorded at the same time. */
  const save = (change: (all: RecordedAnswers) => void) => {
    const all = readRecordings(FOLDER);
    change(all);
    writeFileSync(
      join(FOLDER, RECORDINGS_FILE),
      `${JSON.stringify(all, null, 1)}\n`,
    );
  };
  let failed = 0;

  if (config.LLM_PROVIDER === 'fake') {
    throw new Error('Set LLM_PROVIDER to a real model');
  }
  await seeder.seed();

  async function consult(user: UserDto, id: string): Promise<void> {
    const question = DEMO_QUESTIONS.find((q) => q.id === id);
    if (!question) return;
    const text = question.text[user.locale];
    const mode: ConsultMode = question.specialist ? 'single' : 'consilium';
    const specialistId = question.specialist;
    const { id: conversationId } = await conversations.create(user.id, {
      question: text,
      mode,
      specialistId,
    });
    const started = Date.now();
    const events: Recording['events'] = [];
    const run = await conversations.ask(user, conversationId, text);
    await new Promise<void>((resolve) => {
      run.subscribe({
        next: (event: ConsultEvent) =>
          events.push({ at: Date.now() - started, event }),
        complete: resolve,
      });
    });
    if (events.at(-1)?.event.type !== 'done') {
      failed++;
      console.log(`${user.locale} ${id}: no answer`);
      return;
    }
    const order = DEMO_QUESTIONS.map((q) => q.id);
    save(({ consultations }) => {
      consultations[user.locale] = [
        ...consultations[user.locale].filter((r) => r.id !== id),
        { id, question: text, mode, specialistId, events },
      ].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    });
    console.log(`${user.locale} ${id}: ${Date.now() - started} ms`);
  }

  async function explain(user: UserDto, key: string): Promise<void> {
    const id = demoId(user.locale, key);
    try {
      // The seeder brings the recorded one, which would be returned as it is.
      await db
        .update(documents)
        .set({ explanation: null })
        .where(and(eq(documents.id, id), eq(documents.userId, user.id)));
      const { explanation } = await app
        .get(ExplanationsService)
        .explain(user, id);
      if (!explanation) return;
      save(({ explanations }) => {
        explanations[user.locale][key] = explanation;
      });
      console.log(`${user.locale} explanation ${key}`);
    } catch {
      failed++;
      console.log(`${user.locale} explanation ${key}: failed`);
    }
  }

  try {
    for (const locale of LOCALES) {
      // Fictional data, and only while recording.
      const [row] = await db
        .update(users)
        .set({
          aiConsentAt: new Date(),
          aiConsentProvider: config.LLM_PROVIDER,
          aiConsentVersion: AI_CONSENT_VERSION,
          // Cut short, it is no finished patient: the next start seeds again.
          passwordHash: 'recording',
        })
        .where(eq(users.id, demoUserId(locale)))
        .returning();
      if (!row) throw new Error('No demo patient');
      const user = toUserDto(row, config.LLM_PROVIDER);
      for (const { key } of DEMO_DOCUMENTS) {
        await app
          .get(DocumentIndexer)
          .complete({ userId: user.id, documentId: demoId(locale, key) });
      }
      for (const { id, text } of DEMO_QUESTIONS) {
        const known = recorded.consultations[locale].some(
          (r) => r.id === id && r.question === text[locale],
        );
        if (wanted(locale, id, known)) await consult(user, id);
      }
      for (const { key } of DEMO_DOCUMENTS) {
        const known = key in recorded.explanations[locale];
        if (wanted(locale, key, known)) await explain(user, key);
      }
    }
  } finally {
    await seeder.seed(); // without consent, conversations and vectors
    await app.close();
  }
  return failed;
}

void main().then(
  (failed) => process.exit(failed > 0 ? 1 : 0),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : 'failed');
    process.exit(1);
  },
);
