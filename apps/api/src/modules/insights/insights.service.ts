import { Injectable } from '@nestjs/common';
import type {
  DigestData,
  InsightDto,
  InsightPatch,
  InsightsDto,
  LabInsightData,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { addDays } from '../../common/dates';
import { found } from '../../common/errors/found';
import { LabsRepository } from '../labs/labs.repository';
import { dayOf } from '../conversations/day';
import { MeasurementsService } from '../measurements/measurements.service';
import { RemindersRepository } from '../reminders/reminders.repository';
import { compareLabs } from './compare-labs';
import { digestKinds, digestOf, lastWeek, weekBounds } from './digest';
import { InsightsRepository } from './insights.repository';

const DUE_DAYS = 30;

@Injectable()
export class InsightsService {
  constructor(
    private readonly repository: InsightsRepository,
    private readonly labs: LabsRepository,
    private readonly reminders: RemindersRepository,
    private readonly measurements: MeasurementsService,
    private readonly clock: Clock,
  ) {}

  async list(userId: string): Promise<InsightsDto> {
    const today = dayOf(this.clock.now());
    const [rows, due] = await Promise.all([
      this.repository.list(userId),
      this.reminders.dueUntil(userId, addDays(today, DUE_DAYS)),
    ]);
    const { from } = lastWeek(today);
    return {
      items: rows.flatMap(
        ({ insight, title, date, institution }): InsightDto[] => {
          const { id, status, kind, documentId } = insight;
          const base = {
            id,
            status,
            createdAt: insight.createdAt.toISOString(),
          };
          if (kind === 'digest') {
            const data = insight.data as DigestData;
            const fresh = data.from === from;
            return [{ ...base, kind, ...data, due: fresh ? due : [] }];
          }
          if (!documentId || title === null) return [];
          return [
            {
              ...base,
              kind,
              ...(insight.data as LabInsightData),
              documentId,
              documentTitle: title,
              documentDate: date,
              institution,
            },
          ];
        },
      ),
    };
  }

  /**
   * Last week of everyone who measured something. Runs on Monday morning and
   * at every start, so a week is not lost when the machine was off; a second
   * run only refreshes the numbers.
   */
  async makeDigests(onlyFor?: string, now = this.clock.now()): Promise<number> {
    const week = lastWeek(dayOf(now));
    const bounds = weekBounds(week.from);
    const users = onlyFor
      ? [onlyFor]
      : await this.measurements.usersMeasured(bounds.start, bounds.end);
    for (const userId of users) await this.makeDigest(userId, week, bounds);
    return users.length;
  }

  private async makeDigest(
    userId: string,
    week: { from: string; to: string },
    { before, start, end }: ReturnType<typeof weekBounds>,
  ): Promise<void> {
    const kinds = await Promise.all(
      digestKinds.map(async (kind) =>
        digestOf(
          kind,
          await this.measurements.readings(userId, kind, start, end),
          await this.measurements.readings(userId, kind, before, start),
        ),
      ),
    );
    const readings = kinds.filter((kind) => kind !== null);
    if (readings.length === 0) return;
    await this.repository.save(userId, {
      kind: 'digest',
      dedupeKey: `week:${week.from}`,
      documentId: null,
      data: { ...week, readings },
    });
  }

  async setStatus(
    userId: string,
    id: string,
    patch: InsightPatch,
  ): Promise<void> {
    found(await this.repository.setStatus(userId, id, patch));
  }

  /**
   * Notices what a new document changed, and brings the earlier insights up
   * to date: they hold numbers of documents that may have been corrected or
   * deleted since. Safe to repeat.
   */
  async refreshLabs(userId: string, newDocumentId?: string): Promise<void> {
    const rows = await this.labs.numeric(userId);
    const existing = new Set(await this.repository.documentIds(userId));
    const ids = new Set(existing);
    if (newDocumentId) ids.add(newDocumentId);
    for (const documentId of ids) {
      const changes = compareLabs(rows, documentId, {
        onlyIfNewest: !existing.has(documentId),
      });
      const dedupeKey = `labs:${documentId}`;
      if (changes.length > 0) {
        await this.repository.save(userId, {
          kind: 'labs',
          dedupeKey,
          documentId,
          data: { changes },
        });
      } else if (existing.has(documentId)) {
        await this.repository.remove(userId, dedupeKey);
      }
    }
  }
}
