import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  ConsultEvent,
  ConversationDto,
  ConversationInput,
  ConversationListDto,
  ConversationListItemDto,
} from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../../core/api/api-error';
import { EventStreamClient } from '../../core/api/event-stream';

const BASE = `${API_BASE}/conversations`;

@Injectable({ providedIn: 'root' })
export class ConsultApi {
  private readonly http = inject(HttpClient);
  private readonly streams = inject(EventStreamClient);

  list(): Promise<ConversationListDto> {
    return firstValueFrom(this.http.get<ConversationListDto>(BASE));
  }

  get(id: string): Promise<ConversationDto> {
    return firstValueFrom(this.http.get<ConversationDto>(`${BASE}/${id}`));
  }

  create(input: ConversationInput): Promise<ConversationListItemDto> {
    return firstValueFrom(this.http.post<ConversationListItemDto>(BASE, input));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${BASE}/${id}`));
  }

  ask(
    id: string,
    question: string,
    next: (event: ConsultEvent) => void,
    signal: AbortSignal,
  ): Promise<void> {
    return this.streams.post(
      `${BASE}/${id}/messages`,
      { question },
      next,
      signal,
    );
  }

  retry(
    id: string,
    turnId: string,
    next: (event: ConsultEvent) => void,
    signal: AbortSignal,
  ): Promise<void> {
    return this.streams.post(
      `${BASE}/${id}/messages/${turnId}/retry`,
      null,
      next,
      signal,
    );
  }
}
