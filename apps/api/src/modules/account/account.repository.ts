import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { AnyPgColumn, AnyPgTable } from 'drizzle-orm/pg-core';
import { DB, type Database } from '../../db/database.module';
import {
  allergies,
  conditions,
  conversations,
  deviceConnections,
  documentPages,
  documents,
  healthProfiles,
  insights,
  labResults,
  measurements,
  medications,
  messageCitations,
  messages,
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
} from '../../db/schema';

/** Everything the user gave or got; search vectors and metrics are not. */
const exported = {
  profile: healthProfiles,
  conditions,
  allergies,
  medications,
  documents,
  documentPages,
  labResults,
  measurements,
  deviceConnections,
  symptomEntries,
  photoSeries,
  photos,
  rehabPlans,
  rehabExercises,
  rehabLog,
  reminders,
  insights,
  visitQuestions,
  conversations,
  messages,
  messageCitations,
  shareLinks,
} satisfies Record<string, AnyPgTable & { userId: AnyPgColumn }>;

/** Of no use outside the server. */
const INTERNAL = new Set([
  'userId',
  'storageKey',
  'thumbKey',
  'imageKey',
  'sha256',
  'labsVersion',
  'tokenHash',
  'dedupeKey',
  'externalId',
]);

export type ExportedRow = Record<string, unknown>;
export type ExportTable = keyof typeof exported;

@Injectable()
export class AccountRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async rows(userId: string, name: ExportTable): Promise<ExportedRow[]> {
    const table: AnyPgTable & { userId: AnyPgColumn } = exported[name];
    const rows: ExportedRow[] = await this.db
      .select()
      .from(table)
      .where(eq(table.userId, userId));
    return rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).filter(([key]) => !INTERNAL.has(key)),
      ),
    );
  }

  /** The stored files with what names them. */
  async files(userId: string) {
    const [documentFiles, photoFiles] = await Promise.all([
      this.db
        .select({
          id: documents.id,
          key: documents.storageKey,
          title: documents.title,
          originalName: documents.originalName,
          date: documents.documentDate,
        })
        .from(documents)
        .where(eq(documents.userId, userId)),
      this.db
        .select({
          id: photos.id,
          key: photos.storageKey,
          title: photoSeries.title,
          date: photos.takenOn,
        })
        .from(photos)
        .innerJoin(photoSeries, eq(photoSeries.id, photos.seriesId))
        .where(eq(photos.userId, userId)),
    ]);
    return { documents: documentFiles, photos: photoFiles };
  }

  /** Every other row goes with it by foreign key. */
  async delete(userId: string): Promise<void> {
    await this.db.delete(users).where(eq(users.id, userId));
  }
}

export const exportTables = Object.keys(exported) as ExportTable[];
