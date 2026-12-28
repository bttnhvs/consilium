import { computed, effect, inject, untracked } from '@angular/core';
import type {
  DocumentListItemDto,
  DocumentStatusEvent,
} from '@consilium/shared';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import type { Subscription } from 'rxjs';
import { type ClientErrorCode, toClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { DocumentEventsService } from '../../core/documents/document-events.service';
import { DocumentsApi } from '../../core/documents/documents.api';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ConsentService } from './consent.service';
import {
  type FilterGroup,
  groupByYear,
  groupOf,
  matchesFilter,
} from '../../core/documents/document-labels';

export interface PendingUpload {
  localId: number;
  name: string;
  pages: number;
  percent: number;
  error: ClientErrorCode | null;
}

interface DocumentsState {
  items: DocumentListItemDto[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  filter: FilterGroup;
  uploads: PendingUpload[];
}

const initialState: DocumentsState = {
  items: [],
  status: 'idle',
  filter: 'all',
  uploads: [],
};

/** The list fields of a detail record (drops the extracted data). */
export function toListItem(doc: DocumentListItemDto): DocumentListItemDto {
  return {
    id: doc.id,
    title: doc.title,
    originalName: doc.originalName,
    docType: doc.docType,
    specialty: doc.specialty,
    documentDate: doc.documentDate,
    institution: doc.institution,
    status: doc.status,
    processingStep: doc.processingStep,
    processedPages: doc.processedPages,
    pageCount: doc.pageCount,
    failureCode: doc.failureCode,
    needsCheck: doc.needsCheck,
    createdAt: doc.createdAt,
  };
}

/** Applies a live status event to the list; unknown ids are ignored. */
export function applyStatus(
  items: DocumentListItemDto[],
  event: DocumentStatusEvent,
): DocumentListItemDto[] {
  return items.map((item) =>
    item.id === event.documentId ? { ...item, ...event } : item,
  );
}

/**
 * The user's documents, kept live by the SSE stream. App-wide, so uploads
 * keep their status while the user is on another screen.
 */
export const DocumentsStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ items, filter }) => ({
    readyCount: computed(
      () => items().filter((d) => d.status === 'ready').length,
    ),
    oldestDate: computed(
      () =>
        items()
          .map((d) => d.documentDate)
          .filter((d): d is string => d !== null)
          .sort()[0] ?? null,
    ),
    counts: computed(() => {
      const counts: Record<FilterGroup, number> = {
        all: items().length,
        lab: 0,
        discharge: 0,
        imaging: 0,
        outpatient: 0,
        other: 0,
      };
      for (const item of items()) {
        if (item.status === 'ready') {
          counts[groupOf(item.docType)] += 1;
        }
      }
      return counts;
    }),
    groups: computed(() =>
      groupByYear(items().filter((d) => matchesFilter(d, filter()))),
    ),
  })),
  withMethods(
    (
      store,
      api = inject(DocumentsApi),
      events = inject(DocumentEventsService),
      toasts = inject(ToastService),
      auth = inject(AuthStore),
      consent = inject(ConsentService),
    ) => {
      let live: Subscription | null = null;
      let nextLocalId = 1;

      /** A page opened before a provider change still thinks it has consent. */
      const errorCode = (error: unknown): ClientErrorCode => {
        const { code } = toClientError(error);
        if (code === 'consent_required') {
          auth.consentExpired();
        }
        return code;
      };

      const upsert = (doc: DocumentListItemDto) => {
        const others = store.items().filter((d) => d.id !== doc.id);
        patchState(store, { items: [doc, ...others] });
      };

      const onStatus = async (event: DocumentStatusEvent) => {
        const before = store.items().find((d) => d.id === event.documentId);
        patchState(store, { items: applyStatus(store.items(), event) });
        if (before && before.status !== 'ready' && event.status === 'ready') {
          toasts.show('documents.toast.ready');
          // Title, type and date arrive with the full record.
          try {
            const detail = await api.get(event.documentId);
            patchState(store, {
              items: store
                .items()
                .map((d) => (d.id === detail.id ? toListItem(detail) : d)),
            });
          } catch {
            // The list refresh on the next visit fills it in.
          }
        }
        if (before && event.status === 'failed' && before.status !== 'failed') {
          toasts.show('documents.toast.failed');
        }
      };

      return {
        async load(): Promise<void> {
          live ??= events.statuses$.subscribe((e) => void onStatus(e));
          if (store.status() === 'idle' || store.status() === 'error') {
            patchState(store, { status: 'loading' });
          }
          try {
            const list = await api.list();
            patchState(store, { items: list.items, status: 'ready' });
          } catch {
            if (store.status() !== 'ready') {
              patchState(store, { status: 'error' });
            }
          }
        },

        setFilter(filter: FilterGroup): void {
          patchState(store, { filter });
        },

        /** One PDF, or photos in page order (assembled into one document). */
        upload(files: File[]): void {
          const localId = nextLocalId++;
          const first = files[0];
          patchState(store, {
            uploads: [
              {
                localId,
                name: first?.name ?? '',
                pages: files.length,
                percent: 0,
                error: null,
              },
              ...store.uploads(),
            ],
          });
          const update = (changes: Partial<PendingUpload>) =>
            patchState(store, {
              uploads: store
                .uploads()
                .map((u) => (u.localId === localId ? { ...u, ...changes } : u)),
            });
          const finish = () =>
            patchState(store, {
              uploads: store.uploads().filter((u) => u.localId !== localId),
            });

          api.upload(files).subscribe({
            next: (event) => {
              if (event.kind === 'progress') {
                update({ percent: event.percent });
                return;
              }
              finish();
              upsert(event.document);
              toasts.show(
                event.duplicate
                  ? 'documents.toast.duplicate'
                  : 'documents.toast.uploaded',
              );
            },
            error: (error: unknown) => {
              update({ error: errorCode(error) });
            },
          });
        },

        dismissUpload(localId: number): void {
          patchState(store, {
            uploads: store.uploads().filter((u) => u.localId !== localId),
          });
        },

        /** False when refused or not consented; the user has been told. */
        async reprocess(id: string): Promise<boolean> {
          if (!(await consent.ensure())) {
            return false;
          }
          try {
            upsert(await api.reprocess(id));
            return true;
          } catch (error) {
            toasts.show(`errors.${errorCode(error)}`);
            return false;
          }
        },

        /** Keeps the list in step after a change on the detail page. */
        replace(doc: DocumentListItemDto): void {
          if (store.items().some((d) => d.id === doc.id)) {
            patchState(store, {
              items: store
                .items()
                .map((d) => (d.id === doc.id ? toListItem(doc) : d)),
            });
          }
        },

        /** Sign-out: forget this user's documents and close the stream. */
        reset(): void {
          live?.unsubscribe();
          live = null;
          patchState(store, initialState);
        },

        removeLocal(id: string): void {
          patchState(store, {
            items: store.items().filter((d) => d.id !== id),
          });
        },
      };
    },
  ),
  withHooks((store, auth = inject(AuthStore)) => ({
    onInit(): void {
      // Another account (or none) means these documents are not theirs:
      // forget them and close the stream (sign-out, expired session).
      let userId = untracked(() => auth.user()?.id ?? null);
      effect(() => {
        const current = auth.user()?.id ?? null;
        if (current !== userId) {
          userId = current;
          untracked(() => store.reset());
        }
      });
    },
  })),
);
