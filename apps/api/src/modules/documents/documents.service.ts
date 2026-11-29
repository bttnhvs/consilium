import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type {
  DocType,
  DocumentDetailDto,
  DocumentFileDto,
  DocumentListDto,
  DocumentListItemDto,
  UserDto,
} from '@consilium/shared';
import { API_PREFIX } from '../../api-prefix';
import { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { DocumentRow } from '../../db/schema';
import {
  type IncomingFile,
  prepareUpload,
  UploadRejectedError,
} from '../../ingestion/prepare/prepare-upload';
import {
  createFileToken,
  FILE_URL_TTL_SECONDS,
  verifyFileToken,
} from '../../providers/storage/signed-url';
import {
  documentFileKey,
  StorageProvider,
} from '../../providers/storage/storage.provider';
import { toDetail, toListItem } from './documents.mapper';
import { DocumentsRepository } from './documents.repository';

export interface UploadResult {
  document: DocumentListItemDto;
  /** True when the same content was already uploaded. */
  duplicate: boolean;
}

/** Hook for the processing queue (added with the worker). */
export abstract class DocumentQueue {
  abstract enqueue(
    userId: string,
    documentId: string,
    reprocess?: boolean,
  ): Promise<void>;
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly documents: DocumentsRepository,
    private readonly storage: StorageProvider,
    private readonly queue: DocumentQueue,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async upload(user: UserDto, files: IncomingFile[]): Promise<UploadResult> {
    if (!user.aiConsentAt) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        'consent_required',
        'AI consent required before uploading',
      );
    }
    const prepared = await this.prepare(files);

    const existing = await this.documents.findBySha256(
      user.id,
      prepared.sha256,
    );
    if (existing) {
      return { document: toListItem(existing), duplicate: true };
    }

    const id = randomUUID();
    const storageKey = documentFileKey(user.id, id);
    await this.storage.put(storageKey, prepared.pdf);
    let row: DocumentRow;
    try {
      row = await this.documents.insert({
        id,
        userId: user.id,
        originalName: prepared.originalName,
        storageKey,
        mime: 'application/pdf',
        sizeBytes: prepared.pdf.length,
        pageCount: prepared.pageCount,
        sha256: prepared.sha256,
        status: 'uploaded',
        processingStep: 'queued',
      });
    } catch (error) {
      // Do not leave an orphaned file behind (e.g. a concurrent duplicate).
      await this.storage.delete(storageKey).catch(() => undefined);
      const raced = await this.documents.findBySha256(user.id, prepared.sha256);
      if (raced) {
        return { document: toListItem(raced), duplicate: true };
      }
      throw error;
    }
    await this.queue.enqueue(user.id, row.id);
    this.logger.log(
      { documentId: row.id, pages: row.pageCount },
      'Document uploaded',
    );
    return { document: toListItem(row), duplicate: false };
  }

  async list(userId: string, type?: DocType): Promise<DocumentListDto> {
    const [rows, counts, oldestDate] = await Promise.all([
      this.documents.list(userId, type),
      this.documents.countsByType(userId),
      this.documents.oldestDate(userId),
    ]);
    const countsByType: DocumentListDto['countsByType'] = {};
    let total = 0;
    for (const { docType, count } of counts) {
      total += count;
      if (docType) {
        countsByType[docType] = count;
      }
    }
    return { items: rows.map(toListItem), countsByType, total, oldestDate };
  }

  async get(userId: string, id: string): Promise<DocumentDetailDto> {
    return toDetail(await this.require(userId, id));
  }

  /** Deletes the stored file first, then the rows (pages cascade). */
  async delete(userId: string, id: string): Promise<void> {
    const row = await this.require(userId, id);
    await this.storage.delete(row.storageKey);
    await this.documents.delete(userId, id);
    this.logger.log({ documentId: id }, 'Document deleted');
  }

  /** A 5-minute link the viewer can fetch the decrypted PDF from. */
  async fileLink(userId: string, id: string): Promise<DocumentFileDto> {
    await this.require(userId, id);
    const expires =
      Math.floor(this.clock.now().getTime() / 1000) + FILE_URL_TTL_SECONDS;
    const token = createFileToken(
      { userId, documentId: id, expires },
      this.config.FILE_URL_SECRET,
    );
    return {
      url: `/${API_PREFIX}/documents/${id}/content?token=${encodeURIComponent(token)}`,
      expiresAt: new Date(expires * 1000).toISOString(),
    };
  }

  /** Resolves a signed link to the decrypted PDF, or 404. */
  async content(id: string, token: string): Promise<Buffer> {
    const userId = verifyFileToken(
      token,
      id,
      this.config.FILE_URL_SECRET,
      Math.floor(this.clock.now().getTime() / 1000),
    );
    if (!userId) {
      throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');
    }
    const row = await this.require(userId, id);
    return this.storage.get(row.storageKey);
  }

  private async require(userId: string, id: string): Promise<DocumentRow> {
    const row = await this.documents.findById(userId, id);
    if (!row) {
      throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');
    }
    return row;
  }

  private async prepare(files: IncomingFile[]) {
    try {
      return await prepareUpload(files);
    } catch (error) {
      if (!(error instanceof UploadRejectedError)) {
        throw error;
      }
      if (error.reason === 'too_many_pages') {
        throw new ApiException(
          HttpStatus.BAD_REQUEST,
          'too_many_pages',
          'Too many pages',
        );
      }
      if (error.reason === 'unsupported_file') {
        throw new ApiException(
          HttpStatus.UNSUPPORTED_MEDIA_TYPE,
          'unsupported_file',
          'Unsupported file',
        );
      }
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'bad_request',
        'Invalid upload',
        { reason: error.reason },
      );
    }
  }
}
