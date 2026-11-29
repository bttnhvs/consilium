import {
  HttpErrorResponse,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthStore } from './auth.store';

/** Requests whose 401 is an expected answer, not an expired session. */
const OWN_401 = ['/auth/me', '/auth/login', '/auth/logout'];

/**
 * A 401 from any other endpoint means the session expired or was revoked:
 * forget the user and send them to the login page, then back.
 */
export const unauthorizedInterceptor: HttpInterceptorFn = (req, next) => {
  // Resolved only on a 401: the router itself makes HTTP calls while it is
  // being created (translations for the title), so injecting it eagerly
  // here would be a circular dependency.
  const injector = inject(Injector);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !OWN_401.some((path) => req.url.endsWith(path))
      ) {
        const router = injector.get(Router);
        injector.get(AuthStore).sessionExpired();
        const returnUrl = router.url;
        void router.navigate(['/login'], {
          queryParams: returnUrl === '/' ? {} : { returnUrl },
        });
      }
      return throwError(() => error);
    }),
  );
};
