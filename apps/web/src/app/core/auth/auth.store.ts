import { computed, inject } from '@angular/core';
import type {
  AiConsentDto,
  AuthOptionsDto,
  Locale,
  LoginDto,
  RegisterDto,
  UserDto,
} from '@consilium/shared';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { toClientError } from '../api/api-error';
import { setDemoTime } from '../dates';
import { LanguageService } from '../i18n/language.service';
import { AuthApi } from './auth.api';

export type SessionStatus = 'unknown' | 'authenticated' | 'anonymous';

interface AuthState {
  user: UserDto | null;
  status: SessionStatus;
  /** How this instance can be entered; read once, before signing in. */
  options: AuthOptionsDto | null;
}

const initialState: AuthState = {
  user: null,
  status: 'unknown',
  options: null,
};

/**
 * The signed-in user. `ensureSession` asks the API once per page load
 * (GET /auth/me); guards await it before deciding.
 */
export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ status, user }) => ({
    isAuthenticated: computed(() => status() === 'authenticated'),
    isDemo: computed(() => user()?.isDemo === true),
    hasAiConsent: computed(() => user()?.aiConsentAt != null),
  })),
  withMethods(
    (store, api = inject(AuthApi), language = inject(LanguageService)) => {
      let pending: Promise<void> | null = null;

      const signedIn = (user: UserDto) => {
        setDemoTime(user.isDemo);
        patchState(store, { user, status: 'authenticated' });
        // Visitors of the demo share one account but not its language.
        if (!user.isDemo) language.use(user.locale);
      };

      const signedOut = () => {
        setDemoTime(false);
        patchState(store, { user: null, status: 'anonymous' });
      };

      return {
        ensureSession(): Promise<void> {
          if (store.status() !== 'unknown') {
            return Promise.resolve();
          }
          pending ??= api
            .me()
            .then(signedIn)
            .catch(signedOut)
            .finally(() => (pending = null));
          return pending;
        },

        /** Rejects with a ClientError the form can show. */
        async login(dto: LoginDto): Promise<void> {
          try {
            signedIn(await api.login(dto));
          } catch (error) {
            throw toClientError(error);
          }
        },

        async register(dto: RegisterDto): Promise<void> {
          try {
            signedIn(await api.register(dto));
          } catch (error) {
            throw toClientError(error);
          }
        },

        /** Without an answer it counts as an ordinary instance. */
        async loadOptions(): Promise<void> {
          if (store.options()) return;
          try {
            patchState(store, { options: await api.options() });
          } catch {
            patchState(store, { options: null });
          }
        },

        async enterDemo(): Promise<void> {
          try {
            signedIn(await api.enterDemo(language.locale()));
          } catch (error) {
            throw toClientError(error);
          }
        },

        async logout(): Promise<void> {
          try {
            await api.logout();
          } finally {
            signedOut();
          }
        },

        /** Rejects with a ClientError. */
        async setAiConsent(consent: AiConsentDto): Promise<void> {
          try {
            const user = await api.setAiConsent(consent);
            patchState(store, { user });
          } catch (error) {
            throw toClientError(error);
          }
        },

        /** Switches at once; rejects when it was not saved to the account. */
        async setLocale(locale: Locale): Promise<void> {
          language.use(locale);
          try {
            if (store.isDemo()) {
              // Each language has its own patient.
              signedIn(await api.enterDemo(locale));
              return;
            }
            patchState(store, { user: await api.setLocale(locale) });
          } catch (error) {
            throw toClientError(error);
          }
        },

        /** The server said the consent no longer counts: ask next time. */
        consentExpired(): void {
          const user = store.user();
          if (user) {
            patchState(store, { user: { ...user, aiConsentAt: null } });
          }
        },

        /** The server said 401: the session is gone. */
        sessionExpired: signedOut,
      };
    },
  ),
);
