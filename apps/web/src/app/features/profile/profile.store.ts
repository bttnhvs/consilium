import { inject } from '@angular/core';
import type { ProfileDto } from '@consilium/shared';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { toClientError } from '../../core/api/api-error';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ProfileApi } from './profile.api';

interface ProfileState {
  status: 'loading' | 'ready' | 'error';
  profile: ProfileDto | null;
  saving: boolean;
}

const initialState: ProfileState = {
  status: 'loading',
  profile: null,
  saving: false,
};

/** Provided by the page, so it is fresh on every visit. */
export const ProfileStore = signalStore(
  withState(initialState),
  withMethods(
    (store, api = inject(ProfileApi), toasts = inject(ToastService)) => ({
      async load(): Promise<void> {
        patchState(store, { status: 'loading' });
        try {
          const profile = await api.get();
          patchState(store, { status: 'ready', profile });
        } catch {
          patchState(store, { status: 'error' });
        }
      },

      /**
       * Runs one change, then reads the whole profile again: a condition
       * also changes the suggestions. True when the change was saved.
       */
      async change(
        action: (api: ProfileApi) => Promise<unknown>,
        doneKey: string,
      ): Promise<boolean> {
        patchState(store, { saving: true });
        try {
          await action(api);
          toasts.show(doneKey);
        } catch (error) {
          toasts.show(`errors.${toClientError(error).code}`);
          patchState(store, { saving: false });
          return false;
        }
        try {
          const profile = await api.get();
          patchState(store, { profile, saving: false });
        } catch {
          patchState(store, { status: 'error', saving: false });
        }
        return true;
      },
    }),
  ),
);
