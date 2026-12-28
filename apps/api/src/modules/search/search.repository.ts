import { Inject, Injectable } from '@nestjs/common';
import type { SearchQuery } from '@consilium/shared';
import { and, eq, gte, inArray, lte, type SQL, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { documentChunks, documents } from '../../db/schema';
import type { RankedChunk } from './fuse';
import type { ParsedWord } from './query-words';

/** Passages taken from each list before merging. */
const CANDIDATES = 50;

export type SearchFilters = Pick<SearchQuery, 'specialty' | 'from' | 'to'>;

@Injectable()
export class SearchRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Lets Postgres parse the query, so both sides follow the same rules. */
  async parseWords(query: string): Promise<ParsedWord[]> {
    const words = query.split(/\s+/).filter((word) => word !== '');
    if (words.length === 0) {
      return [];
    }
    const result = await this.db.execute<{ stems: string[]; words: string[] }>(
      sql`
        select
          tsvector_to_array(to_tsvector('hungarian', w)) as stems,
          tsvector_to_array(to_tsvector('simple', f_unaccent(w))) as words
        from jsonb_array_elements_text(${JSON.stringify(words)}::jsonb)
          with ordinality as t(w, n)
        order by n
      `,
    );
    return result.rows.map(({ stems, words }) => ({ stems, words }));
  }

  /**
   * Passages containing any of the terms: most different terms first, then
   * text rank. Title, institution and doctor count for the first passage, so
   * a corrected title is found although it is not in the page text. They
   * can only raise its rank: the longer text must not push page 1 down.
   */
  async byWords(
    userId: string,
    terms: string[],
    filters: SearchFilters,
  ): Promise<RankedChunk[]> {
    const vector = sql`(case when ${documentChunks.chunkNo} = 0
      then ${documentChunks.tsv} || to_tsvector('simple', f_unaccent(concat_ws(' ', ${documents.title}, ${documents.institution}, ${documents.doctor})))
      else ${documentChunks.tsv} end)`;
    const result = await this.db.execute<{
      chunk_id: string;
      document_id: string;
    }>(sql`
      with terms as (
        select term::tsquery as term
        from jsonb_array_elements_text(${JSON.stringify(terms)}::jsonb) as t(term)
      ), hits as (
        select ${documentChunks.id} as chunk_id,
          ${documents.id} as document_id,
          ${documents.documentDate} as document_date,
          ${documentChunks.chunkNo} as chunk_no,
          (select count(*) from terms where ${vector} @@ term) as matched,
          (select sum(greatest(
            ts_rank(${documentChunks.tsv}, term, 1),
            ts_rank(${vector}, term, 1)
          )) from terms) as rank
        from ${documentChunks}
        join ${documents} on ${documents.id} = ${documentChunks.documentId}
        where ${this.visible(userId, filters)}
      )
      select chunk_id, document_id from hits
      -- A passage with one of four words is noise next to one with all four.
      where matched > 0 and matched * 2 >= (select max(matched) from hits)
      order by matched desc, rank desc, document_date desc nulls last,
        chunk_no
      limit ${CANDIDATES}
    `);
    return result.rows.map(toRanked);
  }

  /** Nearest passages by cosine similarity, above the model's threshold. */
  async byMeaning(
    userId: string,
    query: { vector: number[]; model: string; minSimilarity: number },
    filters: SearchFilters,
  ): Promise<RankedChunk[]> {
    const target = JSON.stringify(query.vector);
    const distance = sql`${documentChunks.embedding} <=> ${target}::vector`;
    return this.db.transaction(async (tx) => {
      // The HNSW index knows nothing of user_id: keep scanning until enough
      // of this user's passages are found instead of filtering a fixed set.
      await tx.execute(sql`set local hnsw.iterative_scan = strict_order`);
      const result = await tx.execute<{
        chunk_id: string;
        document_id: string;
        chunk_no: number;
        distance: number;
      }>(sql`
        select ${documentChunks.id} as chunk_id,
          ${documents.id} as document_id,
          ${documentChunks.chunkNo} as chunk_no,
          ${distance} as distance
        from ${documentChunks}
        join ${documents} on ${documents.id} = ${documentChunks.documentId}
        where ${this.visible(userId, filters)}
          and ${documentChunks.embeddingModel} = ${query.model}
        order by ${distance}
        limit ${CANDIDATES}
      `);
      return (
        result.rows
          .filter((row) => 1 - row.distance >= query.minSimilarity)
          // Same distance: the earlier page. Not in SQL, where a second sort
          // key could keep the vector index from being used.
          .sort((a, b) => a.distance - b.distance || a.chunk_no - b.chunk_no)
          .map(toRanked)
      );
    });
  }

  async passages(userId: string, chunkIds: string[]) {
    if (chunkIds.length === 0) {
      return [];
    }
    return this.db
      .select({
        chunkId: documentChunks.id,
        pageNo: documentChunks.pageNo,
        content: documentChunks.content,
        documentId: documents.id,
        title: documents.title,
        originalName: documents.originalName,
        docType: documents.docType,
        specialty: documents.specialty,
        documentDate: documents.documentDate,
        institution: documents.institution,
      })
      .from(documentChunks)
      .innerJoin(documents, eq(documents.id, documentChunks.documentId))
      .where(
        and(
          eq(documentChunks.userId, userId),
          eq(documents.userId, userId),
          inArray(documentChunks.id, chunkIds),
        ),
      );
  }

  private visible(userId: string, filters: SearchFilters): SQL | undefined {
    return and(
      eq(documentChunks.userId, userId),
      eq(documents.userId, userId),
      eq(documents.status, 'ready'),
      filters.specialty
        ? eq(documents.specialty, filters.specialty)
        : undefined,
      filters.from ? gte(documents.documentDate, filters.from) : undefined,
      filters.to ? lte(documents.documentDate, filters.to) : undefined,
    );
  }
}

const toRanked = (row: { chunk_id: string; document_id: string }) => ({
  chunkId: row.chunk_id,
  documentId: row.document_id,
});
