import { Injectable, Logger } from '@nestjs/common';
import { DocumentChunksRepository } from '../modules/documents/document-chunks.repository';
import { DocumentPagesRepository } from '../modules/documents/document-pages.repository';
import { DocumentsRepository } from '../modules/documents/documents.repository';
import { UsersRepository } from '../modules/auth/users.repository';
import { EmbeddingService } from '../providers/embedding/embedding.service';
import { chunkPages } from './chunk-text';

export interface IndexJob {
  userId: string;
  documentId: string;
}

/**
 * Makes a document searchable from its stored page text: passages first
 * (word search works from then on), vectors second. No transcription is
 * repeated, so it also serves documents processed before search existed and
 * a change of embedding model.
 */
@Injectable()
export class DocumentIndexer {
  private readonly logger = new Logger(DocumentIndexer.name);

  constructor(
    private readonly documents: DocumentsRepository,
    private readonly pages: DocumentPagesRepository,
    private readonly chunks: DocumentChunksRepository,
    private readonly users: UsersRepository,
    private readonly embeddings: EmbeddingService,
  ) {}

  /** Rebuilds the passages; vectors follow with embedMissing(). */
  async rebuild({ userId, documentId }: IndexJob): Promise<void> {
    const pages = await this.pages.list(userId, documentId);
    await this.chunks.replace(userId, documentId, chunkPages(pages));
  }

  /** Idempotent: does only what is missing. Throws when embedding fails. */
  async complete(job: IndexJob): Promise<void> {
    const { userId, documentId } = job;
    if (!(await this.documents.findById(userId, documentId))) {
      return; // deleted while queued
    }
    if ((await this.chunks.count(userId, documentId)) === 0) {
      await this.rebuild(job);
    }
    await this.embedMissing(job);
  }

  private async embedMissing({ userId, documentId }: IndexJob): Promise<void> {
    const model = this.embeddings.model;
    const user = await this.users.findById(userId);
    if (!model || !user || !this.embeddings.allowedFor(user)) {
      return; // word search only
    }
    const missing = await this.chunks.withoutEmbedding(
      userId,
      documentId,
      model,
    );
    if (missing.length === 0) {
      return;
    }
    const document = await this.documents.findById(userId, documentId);
    const vectors = await this.embeddings.passages(
      userId,
      documentId,
      missing.map(({ content }) => ({
        title: document?.title ?? null,
        text: content,
      })),
    );
    await this.chunks.setEmbeddings(
      userId,
      model,
      missing.flatMap(({ id }, i) => {
        const embedding = vectors[i];
        return embedding ? [{ id, embedding }] : [];
      }),
    );
    this.logger.log(
      { documentId, passages: missing.length },
      'Document indexed',
    );
  }
}
