import { inject } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  withMethods,
  withState,
} from '@ngrx/signals';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ApiClient } from './api-client';
import { toClientError } from './api-error';

interface ResourceState<T> {
  status: 'loading' | 'ready' | 'error';
  data: T | null;
  saving: boolean;
}

/**
 * One GET and the changes that end in reading it again. For screens whose
 * data is small enough to reload after every change.
 */
export function withResource<T>() {
  return signalStoreFeature(
    withState<ResourceState<T>>({
      status: 'loading',
      data: null,
      saving: false,
    }),
    withMethods(
      (store, api = inject(ApiClient), toasts = inject(ToastService)) => {
        let path = '';
        const read = async () => {
          const data = await api.get<T>(path);
          patchState(store, { status: 'ready', data });
        };
        return {
          async load(from: string = path): Promise<void> {
            path = from;
            patchState(store, { status: 'loading' });
            try {
              await read();
            } catch {
              patchState(store, { status: 'error' });
            }
          },

          /** True when it was saved; otherwise says why not. */
          async change(
            action: (api: ApiClient) => Promise<unknown>,
            doneKey: string | null,
          ): Promise<boolean> {
            if (store.saving()) return false;
            patchState(store, { saving: true });
            try {
              await action(api);
            } catch (error) {
              toasts.show(`errors.${toClientError(error).code}`);
              patchState(store, { saving: false });
              return false;
            }
            if (doneKey) toasts.show(doneKey);
            try {
              await read();
            } catch {
              patchState(store, { status: 'error' });
            }
            patchState(store, { saving: false });
            return true;
          },
        };
      },
    ),
  );
}
