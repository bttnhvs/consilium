import {
  HttpErrorResponse,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import type { ApiError } from '@consilium/shared';
import { throwError } from 'rxjs';
import { AuthStore } from '../auth/auth.store';

/** They store nothing of the patient; the server allows the same. */
const ALLOWED =
  /\/(auth\/(demo|logout)|export\/(visit-summary|emergency-card))$/;

/**
 * Answers a change in the demo with the error the server would give, so
 * every screen says "nothing can be saved here" the way it says any error.
 */
export const demoInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method === 'GET' || ALLOWED.test(req.url)) return next(req);
  // Resolved late: the store itself makes HTTP calls.
  if (!inject(Injector).get(AuthStore).isDemo()) return next(req);
  const error: ApiError = {
    code: 'demo_read_only',
    message: 'The demo is read-only',
  };
  return throwError(
    () => new HttpErrorResponse({ status: 403, url: req.url, error }),
  );
};
