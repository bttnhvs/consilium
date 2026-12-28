import { inject } from '@angular/core';
import type { LabAnalytesDto, LabTrendDto } from '@consilium/shared';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, pipe, switchMap, tap } from 'rxjs';
import { LabsApi } from './labs.api';

type Status = 'loading' | 'ready' | 'error';

interface LabsState {
  status: Status;
  analytes: LabAnalytesDto | null;
  trendStatus: Status;
  /** The previous trend stays on screen until the next one arrives. */
  trend: LabTrendDto | null;
}

const initialState: LabsState = {
  status: 'loading',
  analytes: null,
  trendStatus: 'loading',
  trend: null,
};

/** Lab trends. Provided by the page, so they are fresh on every visit. */
export const LabsStore = signalStore(
  withState(initialState),
  withMethods((store, api = inject(LabsApi)) => ({
    async load(): Promise<void> {
      patchState(store, { status: 'loading' });
      try {
        const analytes = await api.analytes();
        patchState(store, { status: 'ready', analytes });
      } catch {
        patchState(store, { status: 'error' });
      }
    },

    loadTrend: rxMethod<string | null>(
      pipe(
        switchMap((key) => {
          if (!key) return EMPTY;
          patchState(store, { trendStatus: 'loading' });
          return api.trend(key).pipe(
            tap((trend) => patchState(store, { trendStatus: 'ready', trend })),
            catchError(() => {
              patchState(store, { trendStatus: 'error', trend: null });
              return EMPTY;
            }),
          );
        }),
      ),
    ),
  })),
);
