import { Injectable } from '@angular/core';
import type { DocumentStatusEvent } from '@consilium/shared';
import { Observable, share } from 'rxjs';
import { API_BASE } from '../api/api-error';

/**
 * Live processing status (SSE, GET /documents/events). One EventSource is
 * shared by all subscribers and closed when the last one leaves; the
 * browser reconnects on its own after network drops.
 */
@Injectable({ providedIn: 'root' })
export class DocumentEventsService {
  readonly statuses$: Observable<DocumentStatusEvent> =
    new Observable<DocumentStatusEvent>((subscriber) => {
      const source = new EventSource(`${API_BASE}/documents/events`, {
        withCredentials: true,
      });
      const onStatus = (event: MessageEvent<string>) => {
        try {
          subscriber.next(JSON.parse(event.data) as DocumentStatusEvent);
        } catch {
          // Ignore malformed frames; the next one carries the full state.
        }
      };
      source.addEventListener('document.status', onStatus);
      return () => {
        source.removeEventListener('document.status', onStatus);
        source.close();
      };
    }).pipe(share());
}
