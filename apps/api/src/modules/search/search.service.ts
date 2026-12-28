import { Injectable, Logger } from '@nestjs/common';
import type {
  SearchHitDto,
  SearchQuery,
  SearchResultDto,
} from '@consilium/shared';
import { EmbeddingService } from '../../providers/embedding/embedding.service';
import { EmbeddingUnavailableError } from '../../providers/embedding/embedding.types';
import { UsersRepository } from '../auth/users.repository';
import { fuse, type RankedChunk } from './fuse';
import { toTerms } from './query-words';
import { type SearchFilters, SearchRepository } from './search.repository';
import { snippet } from './snippet';

/**
 * Hybrid search (docs/ARCHITECTURE.md, Keresés), for the search page and
 * for the agents' search_documents tool.
 */
@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(
    private readonly repository: SearchRepository,
    private readonly users: UsersRepository,
    private readonly embeddings: EmbeddingService,
  ) {}

  async search(userId: string, query: SearchQuery): Promise<SearchResultDto> {
    const { terms, fused, passages, hybrid } = await this.find(userId, query);
    const prefixes = terms.flatMap((term) => term.prefixes);
    const countsByType: SearchResultDto['countsByType'] = {};
    const items: SearchHitDto[] = [];
    for (const hit of fused) {
      const passage = passages.get(hit.chunkId);
      if (!passage) {
        continue; // deleted in between
      }
      const { docType } = passage;
      if (docType) {
        countsByType[docType] = (countsByType[docType] ?? 0) + 1;
      }
      if (query.type && query.type !== docType) {
        continue;
      }
      items.push({
        documentId: hit.documentId,
        title: passage.title ?? passage.originalName,
        docType,
        specialty: passage.specialty,
        documentDate: passage.documentDate,
        institution: passage.institution,
        page: passage.pageNo,
        snippet: snippet(passage.content, prefixes),
        matchedBy: hit.matchedBy,
        moreMatches: hit.moreMatches,
      });
    }
    return { mode: hybrid ? 'hybrid' : 'words', items, countsByType };
  }

  /** The best passage of each document with its whole text, for agents. */
  async passages(
    userId: string,
    query: SearchQuery,
    limit: number,
  ): Promise<{ documentId: string; page: number; text: string }[]> {
    const { fused, passages } = await this.find(userId, query);
    return fused
      .flatMap((hit) => {
        const passage = passages.get(hit.chunkId);
        return passage && (!query.type || query.type === passage.docType)
          ? [
              {
                documentId: hit.documentId,
                page: passage.pageNo,
                text: passage.content,
              },
            ]
          : [];
      })
      .slice(0, limit);
  }

  private async find(userId: string, query: SearchQuery) {
    const terms = toTerms(await this.repository.parseWords(query.q));
    const [byWords, byMeaning] = await Promise.all([
      terms.length > 0
        ? this.repository.byWords(
            userId,
            terms.map((term) => term.tsquery),
            query,
          )
        : [],
      this.byMeaning(userId, query.q, query),
    ]);
    const fused = fuse(byWords, byMeaning ?? []);
    const passages = new Map(
      (
        await this.repository.passages(
          userId,
          fused.map((hit) => hit.chunkId),
        )
      ).map((passage) => [passage.chunkId, passage]),
    );
    // Counts only: the query is health data and is never logged.
    this.logger.log(
      { byWords: byWords.length, byMeaning: byMeaning?.length ?? null },
      'Search',
    );
    return { terms, fused, passages, hybrid: byMeaning !== null };
  }

  /** Null when this search cannot use meaning; the word search still runs. */
  private async byMeaning(
    userId: string,
    q: string,
    filters: SearchFilters,
  ): Promise<RankedChunk[] | null> {
    const user = await this.users.findById(userId);
    const model = this.embeddings.model;
    if (!user || !model || !this.embeddings.allowedFor(user)) {
      return null;
    }
    try {
      const vector = await this.embeddings.query(userId, q);
      return await this.repository.byMeaning(
        userId,
        { vector, model, minSimilarity: this.embeddings.minSimilarity },
        filters,
      );
    } catch (error) {
      if (error instanceof EmbeddingUnavailableError) {
        return null;
      }
      throw error;
    }
  }
}
