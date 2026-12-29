import {
  HttpClient,
  type HttpEvent,
  HttpEventType,
  type HttpResponse,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AiProviderDto,
  DocumentDetailDto,
  DocumentFileDto,
  DocumentListDto,
  DocumentListItemDto,
  DocumentPatch,
} from '@consilium/shared';
import { filter, firstValueFrom, map, type Observable } from 'rxjs';
import { API_BASE } from '../api/api-error';

export type UploadEvent =
  | { kind: 'progress'; percent: number }
  | { kind: 'done'; document: DocumentListItemDto; duplicate: boolean };

/** HTTP calls for /documents. */
@Injectable({ providedIn: 'root' })
export class DocumentsApi {
  private readonly http = inject(HttpClient);

  /** Which vendor will receive document content (consent text). */
  aiProvider(): Promise<AiProviderDto> {
    return firstValueFrom(
      this.http.get<AiProviderDto>(`${API_BASE}/ai/provider`),
    );
  }

  list(): Promise<DocumentListDto> {
    return firstValueFrom(
      this.http.get<DocumentListDto>(`${API_BASE}/documents`),
    );
  }

  get(id: string): Promise<DocumentDetailDto> {
    return firstValueFrom(
      this.http.get<DocumentDetailDto>(`${API_BASE}/documents/${id}`),
    );
  }

  /** Plain-language explanation; made on the first request, then stored. */
  explain(id: string): Promise<DocumentDetailDto> {
    return firstValueFrom(
      this.http.post<DocumentDetailDto>(
        `${API_BASE}/documents/${id}/explanation`,
        null,
      ),
    );
  }

  /** One PDF or photos in page order; reports upload progress. */
  upload(files: File[]): Observable<UploadEvent> {
    const body = new FormData();
    for (const file of files) {
      body.append('files', file, file.name);
    }
    return this.http
      .post<DocumentListItemDto>(`${API_BASE}/documents`, body, {
        observe: 'events',
        reportProgress: true,
      })
      .pipe(
        filter(
          (event: HttpEvent<DocumentListItemDto>) =>
            event.type === HttpEventType.UploadProgress ||
            event.type === HttpEventType.Response,
        ),
        map((event): UploadEvent => {
          if (event.type === HttpEventType.UploadProgress) {
            const total = event.total ?? 0;
            return {
              kind: 'progress',
              percent: total ? Math.round((event.loaded / total) * 100) : 0,
            };
          }
          const response = event as HttpResponse<DocumentListItemDto>;
          if (!response.body) {
            throw new Error('Empty upload response');
          }
          return {
            kind: 'done',
            document: response.body,
            // 200 means the same content was already uploaded.
            duplicate: response.status === 200,
          };
        }),
      );
  }

  patch(id: string, patch: DocumentPatch): Promise<DocumentDetailDto> {
    return firstValueFrom(
      this.http.patch<DocumentDetailDto>(`${API_BASE}/documents/${id}`, patch),
    );
  }

  reprocess(id: string): Promise<DocumentListItemDto> {
    return firstValueFrom(
      this.http.post<DocumentListItemDto>(
        `${API_BASE}/documents/${id}/reprocess`,
        null,
      ),
    );
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${API_BASE}/documents/${id}`),
    );
  }

  fileLink(id: string): Promise<DocumentFileDto> {
    return firstValueFrom(
      this.http.get<DocumentFileDto>(`${API_BASE}/documents/${id}/file`),
    );
  }
}
