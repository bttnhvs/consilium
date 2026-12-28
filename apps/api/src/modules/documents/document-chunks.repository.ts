import { Inject, Injectable } from '@nestjs/common';
import { AI_CONSENT_VERSION, type AiProvider } from '@consilium/shared';
import { and, asc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { documentChunks } from '../../db/schema';

export interface NewChunk {
  pageNo: number;
  chunkNo: number;
  content: string;
}

@Injectable()
export class DocumentChunksRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Replaces all chunks of a document in one transaction (safe to retry). */
  async replace(
    userId: string,
    documentId: string,
    chunks: NewChunk[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(documentChunks).where(this.owned(userId, documentId));
      if (chunks.length > 0) {
        await tx
          .insert(documentChunks)
          .values(chunks.map((chunk) => ({ ...chunk, userId, documentId })));
      }
    });
  }

  async count(userId: string, documentId: string): Promise<number> {
    return this.db.$count(documentChunks, this.owned(userId, documentId));
  }

  /** Chunks without a vector from the current model. */
  async withoutEmbedding(
    userId: string,
    documentId: string,
    model: string,
  ): Promise<{ id: string; content: string }[]> {
    return this.db
      .select({ id: documentChunks.id, content: documentChunks.content })
      .from(documentChunks)
      .where(
        and(
          this.owned(userId, documentId),
          or(
            isNull(documentChunks.embedding),
            ne(documentChunks.embeddingModel, model),
          ),
        ),
      )
      .orderBy(asc(documentChunks.chunkNo));
  }

  async setEmbeddings(
    userId: string,
    model: string,
    items: { id: string; embedding: number[] }[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const { id, embedding } of items) {
        await tx
          .update(documentChunks)
          .set({ embedding, embeddingModel: model })
          .where(
            and(eq(documentChunks.userId, userId), eq(documentChunks.id, id)),
          );
      }
    });
  }

  /**
   * Maintenance only, never behind a request: ids of ready documents of all
   * users that have no chunks yet, or lack vectors the user agreed to.
   */
  async documentsToIndex(
    model: string | null,
    provider: AiProvider,
  ): Promise<{ userId: string; documentId: string }[]> {
    const result = await this.db.execute<{ user_id: string; id: string }>(sql`
      select d.user_id, d.id
      from documents d
      join users u on u.id = d.user_id
      where d.status = 'ready'
        and exists (
          select 1 from document_pages p
          where p.document_id = d.id and btrim(p.text) <> ''
        )
        and (
          not exists (select 1 from document_chunks c where c.document_id = d.id)
          or (
            ${model}::text is not null
            and u.ai_consent_at is not null
            and u.ai_consent_provider = ${provider}
            and u.ai_consent_version = ${AI_CONSENT_VERSION}
            and exists (
              select 1 from document_chunks c
              where c.document_id = d.id
                and (c.embedding is null or c.embedding_model <> ${model})
            )
          )
        )
    `);
    return result.rows.map((r) => ({ userId: r.user_id, documentId: r.id }));
  }

  private owned(userId: string, documentId: string) {
    return and(
      eq(documentChunks.userId, userId),
      eq(documentChunks.documentId, documentId),
    );
  }
}
