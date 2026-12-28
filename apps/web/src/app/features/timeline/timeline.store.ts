import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import type { TimelineDto } from '@consilium/shared';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../../core/api/api-error';

interface TimelineState {
  status: 'loading' | 'ready' | 'error';
  items: TimelineDto['items'];
}

const initialState: TimelineState = { status: 'loading', items: [] };

/** Provided by the page, so it is fresh on every visit. */
export const TimelineStore = signalStore(
  withState(initialState),
  withMethods((store, http = inject(HttpClient)) => ({
    async load(): Promise<void> {
      patchState(store, { status: 'loading' });
      try {
        const { items } = await firstValueFrom(
          http.get<TimelineDto>(`${API_BASE}/timeline`),
        );
        patchState(store, { status: 'ready', items });
      } catch {
        patchState(store, { status: 'error' });
      }
    },
  })),
);
