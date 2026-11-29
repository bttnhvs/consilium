import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Body,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  type MessageEvent,
  Res,
  Sse,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  type DocumentDetailDto,
  type DocumentFileDto,
  type DocumentListDto,
  type DocumentListItemDto,
  type DocumentListQuery,
  documentListQuerySchema,
  type DocumentPatch,
  documentPatchSchema,
  MAX_PHOTOS_PER_DOCUMENT,
  MAX_UPLOAD_BYTES,
} from '@consilium/shared';
import type { Response } from 'express';
import { interval, map, merge, type Observable } from 'rxjs';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../auth/public.decorator';
import { DocumentEvents } from './document-events.service';
import { DocumentsService } from './documents.service';

/** Keeps proxies from closing an idle stream. */
const HEARTBEAT_MS = 25_000;

const uploadInterceptor = FilesInterceptor('files', MAX_PHOTOS_PER_DOCUMENT, {
  // Files stay in memory: at most 25 MB each, encrypted before storage.
  limits: { fileSize: MAX_UPLOAD_BYTES, files: MAX_PHOTOS_PER_DOCUMENT },
  // Browsers send UTF-8 file names; the default would garble "ő" and "ű".
  defParamCharset: 'utf8',
});

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documents: DocumentsService,
    private readonly events: DocumentEvents,
  ) {}

  /**
   * One PDF, or up to 20 photos of the same document (in page order).
   * 201 with the new document; 200 with the existing one for a duplicate.
   */
  @Post()
  @UseInterceptors(uploadInterceptor)
  async upload(
    @CurrentAuth() auth: RequestAuth,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DocumentListItemDto> {
    const result = await this.documents.upload(
      auth.user,
      (files ?? []).map((f) => ({
        buffer: f.buffer,
        originalName: f.originalname,
      })),
    );
    res.status(result.duplicate ? HttpStatus.OK : HttpStatus.CREATED);
    return result.document;
  }

  @Get()
  list(
    @CurrentAuth() auth: RequestAuth,
    @Query(new ZodValidationPipe(documentListQuerySchema))
    query: DocumentListQuery,
  ): Promise<DocumentListDto> {
    return this.documents.list(auth.user.id, query.type);
  }

  /**
   * Live processing status for the signed-in user (SSE). Declared before
   * ':id' so "events" is not read as a document id.
   */
  @Sse('events')
  statusEvents(@CurrentAuth() auth: RequestAuth): Observable<MessageEvent> {
    return merge(
      this.events
        .forUser(auth.user.id)
        .pipe(map((data) => ({ type: 'document.status', data }))),
      interval(HEARTBEAT_MS).pipe(map(() => ({ type: 'ping', data: '' }))),
    );
  }

  @Get(':id')
  get(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentDetailDto> {
    return this.documents.get(auth.user.id, id);
  }

  @Patch(':id')
  patch(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(documentPatchSchema)) body: DocumentPatch,
  ): Promise<DocumentDetailDto> {
    return this.documents.patch(auth.user.id, id, body);
  }

  @Post(':id/reprocess')
  @HttpCode(HttpStatus.ACCEPTED)
  reprocess(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentListItemDto> {
    return this.documents.reprocess(auth.user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.documents.delete(auth.user.id, id);
  }

  /** A short-lived link to the original (docs/ARCHITECTURE.md, API terv). */
  @Get(':id/file')
  file(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentFileDto> {
    return this.documents.fileLink(auth.user.id, id);
  }

  /**
   * The decrypted PDF. Public route: the signed token is the authorisation,
   * so the PDF viewer can fetch it like any URL until the token expires.
   */
  @Public()
  @Get(':id/content')
  async content(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('token') token: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const pdf = await this.documents.content(id, token ?? '');
    res.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: 'inline; filename="document.pdf"',
      length: pdf.length,
    });
  }
}
