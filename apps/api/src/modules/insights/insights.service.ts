import { Injectable } from '@nestjs/common';
import type {
  DigestData,
  InsightDto,
  InsightPatch,
  InsightsDto,
  LabInsightData,
} from '@consilium/shared';
import { found } from '../../common/errors/found';
import { LabsRepository } from '../labs/labs.repository';
import { compareLabs } from './compare-labs';
import { InsightsRepository } from './insights.repository';

@Injectable()
export class InsightsService {
  constructor(
    private readonly repository: InsightsRepository,
    private readonly labs: LabsRepository,
  ) {}

  async list(userId: string): Promise<InsightsDto> {
    const rows = await this.repository.list(userId);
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
            return [{ ...base, kind, ...data }];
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
