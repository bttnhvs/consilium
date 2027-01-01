import { inject } from '@angular/core';
import { type CanActivateFn, type CanMatchFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/** Signed-in users only; others go to /login and come back afterwards. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  await auth.ensureSession();
  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/login'], {
    queryParams: state.url === '/' ? {} : { returnUrl: state.url },
  });
};

/**
 * Login and register pages: a signed-in user goes straight to the app. The
 * public demo has neither, only its start page, and the other way round.
 */
export const guestGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  await auth.ensureSession();
  if (auth.isAuthenticated()) return router.createUrlTree(['/']);
  await auth.loadOptions();
  const demo = auth.options()?.demo === true;
  if (demo === (route.routeConfig?.path === 'start')) return true;
  return router.createUrlTree([demo ? '/start' : '/login'], {
    queryParams: route.queryParams,
  });
};

/** A page the demo has in another form. */
export const demoMatch: CanMatchFn = async () => {
  const auth = inject(AuthStore);
  await auth.ensureSession();
  return auth.isDemo();
};
