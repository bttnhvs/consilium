import { computed, inject } from '@angular/core';
import type { InsightDto, InsightPatch } from '@consilium/shared';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { toClientError } from '../../core/api/api-error';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { InsightsApi } from './insights.api';

interface InsightsState {
  status: 'loading' | 'ready' | 'error';
  items: InsightDto[];
}

const initialState: InsightsState = { status: 'loading', items: [] };

/** Provided by the page, so it is fresh on every visit. */
export const InsightsStore = signalStore(
  withState(initialState),
  withComputed(({ items }) => ({
    shown: computed(() => items().filter((i) => i.status !== 'dismissed')),
    hidden: computed(() => items().filter((i) => i.status === 'dismissed')),
  })),
  withMethods(
    (store, api = inject(InsightsApi), toasts = inject(ToastService)) => ({
      /** Keeps what is on screen when a repeated load fails. */
      async load(): Promise<void> {
        try {
          const { items } = await api.list();
          patchState(store, { status: 'ready', items });
        } catch {
          if (store.status() !== 'ready') {
            patchState(store, { status: 'error' });
          }
        }
      },

      async retry(): Promise<void> {
        patchState(store, { status: 'loading' });
        await this.load();
      },

      /** They keep their "new" tag until the next visit. */
      async markSeen(): Promise<void> {
        const fresh = store.items().filter(({ status }) => status === 'new');
        // Not worth a message when it fails: they stay new.
        await Promise.allSettled(
          fresh.map(({ id }) => api.setStatus(id, 'seen')),
        );
      },

      async setStatus(
        id: string,
        status: InsightPatch['status'],
      ): Promise<void> {
        try {
          await api.setStatus(id, status);
          patchState(store, {
            items: store
              .items()
              .map((item) => (item.id === id ? { ...item, status } : item)),
          });
          toasts.show(
            status === 'dismissed' ? 'insights.hidden' : 'insights.shown',
          );
        } catch (error) {
          toasts.show(`errors.${toClientError(error).code}`);
        }
      },
    }),
  ),
);
