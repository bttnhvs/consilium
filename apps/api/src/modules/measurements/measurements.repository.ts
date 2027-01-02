import { Inject, Injectable } from '@nestjs/common';
import {
  type MeasurementMetric,
  measurementMetrics,
  type MeasurementSource,
  METRIC_UNITS,
} from '@consilium/shared';
import {
  and,
  countDistinct,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DB, type Database } from '../../db/database.module';
import {
  deviceConnections,
  measurementImports,
  type MeasurementRow,
  measurements,
} from '../../db/schema';
import type { NewReading } from './readings';

/** Postgres takes at most 65,535 parameters in one statement. */
const ROWS_PER_INSERT = 2_000;

const GROWING: MeasurementMetric[] = ['steps', 'sleep_minutes'];

type Writer = Pick<Database, 'insert' | 'select'>;

@Injectable()
export class MeasurementsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Across users: for background jobs, never for a request. */
  async usersMeasured(from: Date, to: Date): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ userId: measurements.userId })
      .from(measurements)
      .where(
        and(
          isNotNull(measurements.value),
          gte(measurements.measuredAt, from),
          lte(measurements.measuredAt, to),
        ),
      );
    return rows.map(({ userId }) => userId);
  }

  /**
   * Whole readings (all their rows) that have the metric and were measured
   * in the period; with `storedBy` only what was known at that time.
   */
  async list(
    userId: string,
    metric: MeasurementMetric,
    from: Date,
    to: Date,
    storedBy?: Date,
  ): Promise<MeasurementRow[]> {
    const main = alias(measurements, 'main');
    return (
      this.db
        .select()
        .from(measurements)
        .where(
          and(
            eq(measurements.userId, userId),
            isNotNull(measurements.value),
            gte(measurements.measuredAt, from),
            lte(measurements.measuredAt, to),
            storedBy && lte(measurements.createdAt, storedBy),
            exists(
              this.db
                .select({ one: sql`1` })
                .from(main)
                .where(
                  and(
                    eq(main.userId, userId),
                    eq(main.metric, metric),
                    isNotNull(main.value),
                    eq(main.source, measurements.source),
                    eq(main.externalId, measurements.externalId),
                  ),
                ),
            ),
          ),
        )
        // Two readings within a minute: the one entered later is the newer.
        .orderBy(
          desc(measurements.measuredAt),
          desc(measurements.createdAt),
          measurements.externalId,
        )
    );
  }

  /** The newest row of each metric, optionally from one source. */
  async latest(
    userId: string,
    source?: MeasurementSource,
  ): Promise<MeasurementRow[]> {
    return this.db
      .selectDistinctOn([measurements.metric])
      .from(measurements)
      .where(
        and(
          eq(measurements.userId, userId),
          isNotNull(measurements.value),
          source && eq(measurements.source, source),
        ),
      )
      .orderBy(
        measurements.metric,
        desc(measurements.measuredAt),
        desc(measurements.createdAt),
      );
  }

  /** Values stored in a period, to tell what an import would repeat. */
  async values(
    userId: string,
    from: Date,
    to: Date,
  ): Promise<Pick<MeasurementRow, 'metric' | 'value' | 'measuredAt'>[]> {
    return this.db
      .select({
        metric: measurements.metric,
        value: measurements.value,
        measuredAt: measurements.measuredAt,
      })
      .from(measurements)
      .where(
        and(
          eq(measurements.userId, userId),
          isNotNull(measurements.value),
          gte(measurements.measuredAt, from),
          lte(measurements.measuredAt, to),
        ),
      );
  }

  /** Saves what is new, and daily totals that changed. Returns how many are new. */
  async add(
    userId: string,
    source: MeasurementSource,
    readings: readonly NewReading[],
  ): Promise<number> {
    return this.insert(this.db, userId, source, readings, null);
  }

  async addImport(
    userId: string,
    fileName: string,
    readings: readonly NewReading[],
  ): Promise<number> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(measurementImports)
        .values({ userId, fileName })
        .returning({ id: measurementImports.id });
      if (!row) throw new Error('import was not created');
      const added = await this.insert(tx, userId, 'import', readings, row.id);
      return added;
    });
  }

  private async insert(
    db: Writer,
    userId: string,
    source: MeasurementSource,
    readings: readonly NewReading[],
    importId: string | null,
  ): Promise<number> {
    if (readings.length === 0) return 0;
    const deleted = await this.deletedIds(db, userId, source, readings);
    // Postgres refuses to update a row twice in one statement.
    const unique = new Map(readings.map((r) => [r.externalId, r]));
    const rows = [...unique.values()]
      .filter(({ externalId }) => !deleted.has(externalId))
      .flatMap(({ externalId, measuredAt, device, values }) =>
        measurementMetrics.flatMap((metric) => {
          const value = values[metric];
          return value === undefined
            ? []
            : [
                {
                  userId,
                  source,
                  metric,
                  value,
                  unit: METRIC_UNITS[metric],
                  measuredAt,
                  device,
                  externalId,
                  importId,
                },
              ];
        }),
      );
    const added = new Set<string>();
    for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
      const inserted = await db
        .insert(measurements)
        .values(rows.slice(i, i + ROWS_PER_INSERT))
        .onConflictDoUpdate({
          target: [
            measurements.userId,
            measurements.source,
            measurements.externalId,
            measurements.metric,
          ],
          set: {
            value: sql`excluded.value`,
            measuredAt: sql`excluded.measured_at`,
            device: sql`excluded.device`,
            updatedAt: new Date(),
          },
          // Steps grow during the day and a watch may correct a night. Any
          // other reading stays as it was, and so does a deleted one.
          setWhere: and(
            inArray(measurements.metric, GROWING),
            isNotNull(measurements.value),
            sql`${measurements.value} is distinct from excluded.value`,
          ),
        })
        .returning({
          externalId: measurements.externalId,
          // Zero in a row that was inserted, not updated.
          isNew: sql<boolean>`(xmax = 0)`,
        });
      for (const { externalId, isNew } of inserted) {
        if (isNew) added.add(externalId);
      }
    }
    return added.size;
  }

  /** A deleted reading stays deleted, even if a new value joins it later. */
  private async deletedIds(
    db: Writer,
    userId: string,
    source: MeasurementSource,
    readings: readonly NewReading[],
  ): Promise<Set<string>> {
    // Only synced readings leave a mark; an import may be repeated.
    if (source !== 'health_connect') return new Set();
    const rows = await db
      .select({ externalId: measurements.externalId })
      .from(measurements)
      .where(
        and(
          eq(measurements.userId, userId),
          eq(measurements.source, source),
          isNull(measurements.value),
          inArray(
            measurements.externalId,
            readings.map((r) => r.externalId),
          ),
        ),
      );
    return new Set(rows.map((r) => r.externalId));
  }

  /** Deletes the whole reading the row belongs to. */
  async remove(userId: string, id: string): Promise<boolean> {
    const [row] = await this.db
      .select()
      .from(measurements)
      .where(
        and(
          eq(measurements.userId, userId),
          eq(measurements.id, id),
          isNotNull(measurements.value),
        ),
      );
    if (!row) return false;
    const reading = and(
      eq(measurements.userId, userId),
      eq(measurements.source, row.source),
      eq(measurements.externalId, row.externalId),
    );
    if (row.source === 'health_connect') {
      await this.db
        .update(measurements)
        .set({ value: null, device: null, updatedAt: new Date() })
        .where(reading);
    } else {
      await this.db.delete(measurements).where(reading);
    }
    return true;
  }

  async listImports(
    userId: string,
  ): Promise<
    { id: string; fileName: string; createdAt: Date; count: number }[]
  > {
    return this.db
      .select({
        id: measurementImports.id,
        fileName: measurementImports.fileName,
        createdAt: measurementImports.createdAt,
        count: countDistinct(measurements.externalId),
      })
      .from(measurementImports)
      .innerJoin(measurements, eq(measurements.importId, measurementImports.id))
      .where(
        and(
          eq(measurementImports.userId, userId),
          eq(measurements.userId, userId),
        ),
      )
      .groupBy(measurementImports.id)
      .orderBy(desc(measurementImports.createdAt));
  }

  async removeImport(userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(measurementImports)
      .where(
        and(
          eq(measurementImports.userId, userId),
          eq(measurementImports.id, id),
        ),
      )
      .returning({ id: measurementImports.id });
    return rows.length > 0;
  }

  async phone(
    userId: string,
  ): Promise<{ id: string; lastSyncAt: Date } | undefined> {
    const [row] = await this.db
      .select({
        id: deviceConnections.id,
        lastSyncAt: deviceConnections.lastSyncAt,
      })
      .from(deviceConnections)
      .where(
        and(
          eq(deviceConnections.userId, userId),
          eq(deviceConnections.provider, 'health_connect'),
        ),
      );
    return row;
  }

  /** Only a connection that still exists: a disconnect stays. */
  async markSynced(userId: string, at: Date): Promise<void> {
    await this.db
      .update(deviceConnections)
      .set({ lastSyncAt: at, updatedAt: at })
      .where(
        and(
          eq(deviceConnections.userId, userId),
          eq(deviceConnections.provider, 'health_connect'),
        ),
      );
  }

  async connectPhone(userId: string, at: Date): Promise<void> {
    await this.db
      .insert(deviceConnections)
      .values({ userId, provider: 'health_connect', lastSyncAt: at })
      .onConflictDoUpdate({
        target: [deviceConnections.userId, deviceConnections.provider],
        set: { lastSyncAt: at, updatedAt: at },
      });
  }

  async removeDevice(userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(deviceConnections)
      .where(
        and(eq(deviceConnections.userId, userId), eq(deviceConnections.id, id)),
      )
      .returning({ id: deviceConnections.id });
    return rows.length > 0;
  }
}
