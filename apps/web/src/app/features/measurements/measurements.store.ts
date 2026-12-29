import { inject } from '@angular/core';
import type { MeasurementsDto, MeasurementsQuery } from '@consilium/shared';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, pipe, switchMap, tap } from 'rxjs';
import { toClientError } from '../../core/api/api-error';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { MeasurementsApi } from './measurements.api';

interface MeasurementsState {
  status: 'loading' | 'ready' | 'error';
  /** The previous chart stays on screen until the next one arrives. */
  data: MeasurementsDto | null;
}

const initialState: MeasurementsState = { status: 'loading', data: null };

/** Provided by the page, so it is fresh on every visit. */
export const MeasurementsStore = signalStore(
  withState(initialState),
  withMethods(
    (store, api = inject(MeasurementsApi), toasts = inject(ToastService)) => ({
      load: rxMethod<MeasurementsQuery>(
        pipe(
          switchMap((query) => {
            patchState(store, { status: 'loading' });
            return api.list(query).pipe(
              tap((data) => patchState(store, { status: 'ready', data })),
              catchError(() => {
                patchState(store, { status: 'error', data: null });
                return EMPTY;
              }),
            );
          }),
        ),
      ),

      async remove(id: string): Promise<boolean> {
        try {
          await api.remove(id);
          toasts.show('measurements.deleted');
          return true;
        } catch (error) {
          toasts.show(`errors.${toClientError(error).code}`);
          return false;
        }
      },
    }),
  ),
);
