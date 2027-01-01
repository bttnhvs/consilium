import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  DEMO_NOW,
  type Locale,
  locales,
  METRIC_UNITS,
  measurementMetrics,
} from '@consilium/shared';
import { eq, inArray } from 'drizzle-orm';
import { DB, type Database } from '../db/database.module';
import {
  allergies,
  conditions,
  deviceConnections,
  documentPages,
  documents,
  healthProfiles,
  insights,
  measurementImports,
  measurements,
  medications,
  photos,
  photoSeries,
  rehabExercises,
  rehabLog,
  rehabPlans,
  reminders,
  shareLinks,
  symptomEntries,
  users,
  visitQuestions,
} from '../db/schema';
import { DocumentIndexer } from '../ingestion/document-indexer';
import { InsightsService } from '../modules/insights/insights.service';
import { LabsBuilder } from '../modules/labs/labs-builder';
import { suggestReminders } from '../modules/reminders/suggest-reminders';
import { preparePhoto } from '../modules/photos/prepare-photo';
import {
  documentFileKey,
  photoFileKey,
  StorageProvider,
} from '../providers/storage/storage.provider';
import { DEMO_FILES } from './demo-files';
import { demoId, demoUserId } from './demo-ids';
import { DEMO_DOCUMENTS } from './documents';
import { extractionOf, pageTexts } from './page-text';
import * as patient from './patient';
import { readRecordings } from './recordings';

const DAY_MS = 86_400_000;
const morning = (date: string) => new Date(`${date}T07:30:00Z`);
const stamps = (at: Date) => ({ createdAt: at, updatedAt: at });

/** Creates the demo patient (docs/ARCHITECTURE.md, Demó mód). */
@Injectable()
export class DemoSeeder {
  private readonly logger = new Logger(DemoSeeder.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly storage: StorageProvider,
    private readonly labs: LabsBuilder,
    private readonly insights: InsightsService,
    private readonly indexer: DocumentIndexer,
  ) {}

  /** Does nothing when this very patient is already there. */
  async ensure(): Promise<void> {
    const ids = locales.map(demoUserId);
    const rows = await this.db
      .select({ mark: users.passwordHash })
      .from(users)
      .where(inArray(users.id, ids));
    const mark = contentMark();
    if (rows.length === ids.length && rows.every((r) => r.mark === mark)) {
      return;
    }
    await this.seed();
  }

  async seed(): Promise<void> {
    for (const locale of locales) {
      const userId = demoUserId(locale);
      await this.db.delete(users).where(eq(users.id, userId));
      await this.db.insert(users).values({
        id: userId,
        email: `eszter.szabo.${locale}@example.invalid`,
        passwordHash: 'seeding',
        locale,
        isDemo: true,
        ...stamps(morning('2025-08-22')),
      });
      await this.addDocuments(userId, locale);
      await this.addProfile(userId, locale);
      await this.addMeasurements(userId, locale);
      await this.addDiaries(userId, locale);
      await this.addPhotos(userId, locale);
      await this.addInsights(userId);
      // Written last, so a seeding cut short is done again.
      await this.db
        .update(users)
        .set({ passwordHash: contentMark() })
        .where(eq(users.id, userId));
    }
    this.logger.log({ documents: DEMO_DOCUMENTS.length }, 'Demo seeded');
  }

  /** The demo keeps its files on a disk that is empty after every start. */
  async copyFiles(): Promise<void> {
    await Promise.all(
      locales.flatMap((locale) => {
        const userId = demoUserId(locale);
        return [
          ...DEMO_DOCUMENTS.map(async ({ key }) =>
            this.storage.put(
              documentFileKey(userId, demoId(locale, key)),
              await readFile(join(DEMO_FILES, `${key}.pdf`)),
            ),
          ),
          ...patient.PHOTO_SERIES.flatMap(({ key, photos }) =>
            photos.map(async (_, i) => {
              const name = `${key}-${i + 1}`;
              const photo = await preparePhoto(
                await readFile(join(DEMO_FILES, `${name}.jpg`)),
              );
              if (!photo) throw new Error(`Unreadable demo photo ${name}`);
              const id = demoId(locale, name);
              await this.storage.put(
                photoFileKey(userId, id, 'full'),
                photo.full,
              );
              await this.storage.put(
                photoFileKey(userId, id, 'thumb'),
                photo.thumb,
              );
            }),
          ),
        ];
      }),
    );
  }

  private async addDocuments(userId: string, locale: Locale): Promise<void> {
    const explanations = readRecordings(DEMO_FILES).explanations[locale];
    const inOrder = [...DEMO_DOCUMENTS].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    for (const document of inOrder) {
      const id = demoId(locale, document.key);
      const file = await readFile(join(DEMO_FILES, `${document.key}.pdf`));
      const summary = document.summary[locale];
      const added = new Date(morning(document.date).getTime() + DAY_MS);
      await this.db.insert(documents).values({
        id,
        userId,
        title: document.title,
        originalName: `${document.key}.pdf`,
        docType: document.type,
        specialty: document.specialty,
        documentDate: document.date,
        institution: document.institution,
        doctor: document.doctor,
        language: document.language,
        status: 'ready',
        processedPages: document.pages.length,
        pageCount: document.pages.length,
        storageKey: documentFileKey(userId, id),
        mime: 'application/pdf',
        sizeBytes: file.length,
        sha256: createHash('sha256').update(file).digest('hex'),
        summary,
        extraction: extractionOf(document, summary),
        explanation: explanations[document.key] ?? null,
        processedAt: added,
        ...stamps(added),
      });
      await this.db.insert(documentPages).values(
        pageTexts(document).map((text, i) => ({
          userId,
          documentId: id,
          pageNo: i + 1,
          text,
        })),
      );
      await this.labs.rebuild(userId, id);
      if (document.labs) await this.insights.refreshLabs(userId, id);
      await this.indexer.rebuild({ userId, documentId: id });
    }
  }

  private async addProfile(userId: string, locale: Locale): Promise<void> {
    await this.db.insert(healthProfiles).values({
      userId,
      ...patient.BASICS,
      dismissedSuggestions: answeredSuggestions(locale),
    });
    await this.db.insert(conditions).values(
      patient.CONDITIONS.map((c) => ({
        userId,
        name: c.name[locale],
        icd10Code: c.code,
        status: c.status,
        sinceYear: c.since,
        sourceDocumentId: demoId(locale, c.document),
      })),
    );
    await this.db.insert(allergies).values(
      patient.ALLERGIES.map((a) => ({
        userId,
        substance: a.substance[locale],
        reaction: a.reaction[locale],
        severity: a.severity,
      })),
    );
    await this.db.insert(medications).values(
      patient.MEDICATIONS.map((m) => ({
        userId,
        name: m.name[locale],
        kind: m.kind,
        activeIngredient: m.ingredient?.[locale] ?? null,
        dose: m.dose[locale],
        schedule: m.schedule[locale],
        startDate: m.start,
        endDate: m.end,
        ...stamps(morning(m.start)),
      })),
    );
  }

  private async addMeasurements(userId: string, locale: Locale) {
    const importId = demoId(locale, 'import');
    const importedOn = morning('2026-07-01');
    await this.db.insert(measurementImports).values({
      id: importId,
      userId,
      fileName:
        locale === 'hu' ? 'vernyomas-2026.csv' : 'blood-pressure-2026.csv',
      ...stamps(importedOn),
    });
    const rows = patient.readings().flatMap((reading) =>
      measurementMetrics.flatMap((metric) => {
        const value = reading.values[metric];
        if (value === undefined) return [];
        return [
          {
            userId,
            metric,
            value,
            unit: METRIC_UNITS[metric],
            measuredAt: reading.at,
            source: reading.imported
              ? ('import' as const)
              : ('health_connect' as const),
            device: reading.device,
            externalId: reading.key,
            importId: reading.imported ? importId : null,
            // What an answer was based on was stored before it.
            ...stamps(reading.imported ? importedOn : reading.at),
          },
        ];
      }),
    );
    for (let i = 0; i < rows.length; i += 500) {
      await this.db.insert(measurements).values(rows.slice(i, i + 500));
    }
    await this.db.insert(deviceConnections).values({
      userId,
      provider: 'health_connect',
      lastSyncAt: new Date('2026-11-17T06:50:00Z'),
      ...stamps(importedOn),
    });
  }

  private async addDiaries(userId: string, locale: Locale): Promise<void> {
    await this.db.insert(symptomEntries).values(
      patient.SYMPTOMS.map((s) => ({
        userId,
        date: s.date,
        text: s.text[locale],
        severity: s.severity,
        tags: s.tags.map((tag) => tag[locale]),
        ...stamps(new Date(`${s.date}T19:00:00Z`)),
      })),
    );
    await this.db.insert(reminders).values(
      patient.REMINDERS.map((r) => ({
        userId,
        kind: r.kind,
        title: r.title[locale],
        note: r.note?.[locale] ?? null,
        dueOn: r.due,
        repeatMonths: r.repeat,
        doneOn: r.done,
        sourceDocumentId: r.document && demoId(locale, r.document),
      })),
    );
    await this.db.insert(visitQuestions).values(
      patient.VISIT_QUESTIONS.map((text, i) => ({
        userId,
        text: text[locale],
        fromConsult: i === 0,
        ...stamps(new Date(morning('2026-11-14').getTime() + i * DAY_MS)),
      })),
    );
    await this.db.insert(shareLinks).values({
      userId,
      // No token has this hash: the link is only there to be seen.
      tokenHash: `demo-${locale}`,
      label: patient.SHARE.label,
      documentIds: patient.SHARE.documents.map((key) => demoId(locale, key)),
      expiresAt: new Date('2026-11-22T17:00:00Z'),
      openedCount: 1,
      lastOpenedAt: new Date('2026-11-16T09:12:00Z'),
      ...stamps(new Date('2026-11-15T17:00:00Z')),
    });
    for (const plan of patient.PLANS) await this.addPlan(userId, locale, plan);
  }

  private async addPlan(
    userId: string,
    locale: Locale,
    plan: patient.DemoPlan,
  ): Promise<void> {
    const planId = demoId(locale, `plan-${plan.key}`);
    const added = morning(plan.start);
    await this.db.insert(rehabPlans).values({
      id: planId,
      userId,
      title: plan.title[locale],
      note: plan.note?.[locale] ?? null,
      startedOn: plan.start,
      endedOn: plan.end,
      sourceDocumentId: plan.document && demoId(locale, plan.document),
      ...stamps(added),
    });
    const today = DEMO_NOW.slice(0, 10);
    const until = Date.parse(plan.end ?? today);
    for (const [index, exercise] of plan.exercises.entries()) {
      const exerciseId = demoId(locale, `exercise-${exercise.key}`);
      await this.db.insert(rehabExercises).values({
        id: exerciseId,
        userId,
        planId,
        name: exercise.name[locale],
        amount: exercise.amount[locale],
        timesPerDay: exercise.timesPerDay,
        instructions: exercise.instructions?.[locale] ?? null,
        ...stamps(new Date(added.getTime() + index * 60_000)),
      });
      const log = [];
      for (let t = Date.parse(plan.start); t <= until; t += DAY_MS) {
        const day = new Date(t).toISOString().slice(0, 10);
        const luck = patient.noise(t / DAY_MS + index * 31);
        const times =
          day === today
            ? index === 0
              ? 1
              : 0 // the demo day has only begun
            : luck < plan.diligence
              ? exercise.timesPerDay
              : Math.floor(exercise.timesPerDay / 2);
        if (times > 0) log.push({ userId, exerciseId, day, times });
      }
      await this.db.insert(rehabLog).values(log);
    }
  }

  private async addPhotos(userId: string, locale: Locale): Promise<void> {
    for (const series of patient.PHOTO_SERIES) {
      const seriesId = demoId(locale, `series-${series.key}`);
      await this.db.insert(photoSeries).values({
        id: seriesId,
        userId,
        title: series.title[locale],
        bodyArea: series.area[locale],
      });
      await this.db.insert(photos).values(
        series.photos.map(({ date, note }, i) => {
          const id = demoId(locale, `${series.key}-${i + 1}`);
          return {
            id,
            userId,
            seriesId,
            takenOn: date,
            note: note?.[locale] ?? null,
            storageKey: photoFileKey(userId, id, 'full'),
            thumbKey: photoFileKey(userId, id, 'thumb'),
            ...stamps(morning(date)),
          };
        }),
      );
    }
  }

  /** When they were noticed: the day after the document, and on Monday. */
  private async addInsights(userId: string): Promise<void> {
    await this.insights.makeDigests(userId, new Date(DEMO_NOW));
    const rows = await this.db
      .select({
        id: insights.id,
        kind: insights.kind,
        added: documents.createdAt,
      })
      .from(insights)
      .leftJoin(documents, eq(documents.id, insights.documentId))
      .where(eq(insights.userId, userId));
    for (const { id, added } of rows) {
      const at = added ?? new Date('2026-11-16T05:00:00Z');
      const recent = at > new Date('2026-10-01T00:00:00Z');
      await this.db
        .update(insights)
        .set({ status: recent ? 'new' : 'seen', ...stamps(at) })
        .where(eq(insights.id, id));
    }
  }
}

/** Check-ups that already have a reminder are not offered again. */
function answeredSuggestions(locale: Locale): string[] {
  const planned = new Set(patient.REMINDERS.map((r) => r.due));
  const sources = DEMO_DOCUMENTS.map((document) => ({
    documentId: demoId(locale, document.key),
    documentTitle: document.title,
    followUps: extractionOf(document, '').followUps,
  }));
  return suggestReminders(sources, [], DEMO_NOW.slice(0, 10))
    .filter(({ dueOn }) => planned.has(dueOn))
    .map(({ key }) => key);
}

/** Changes whenever the patient does, so a new release seeds again. */
function contentMark(): string {
  const content = JSON.stringify([
    patient,
    patient.readings(),
    DEMO_DOCUMENTS,
    readRecordings(DEMO_FILES).explanations,
  ]);
  return `demo:${createHash('sha256').update(content).digest('hex')}`;
}
