import { HttpErrorResponse } from '@angular/common/http';
import { type ApiErrorCode, apiErrorSchema } from '@consilium/shared';

/** API codes plus the one failure only the client can see. */
export type ClientErrorCode = ApiErrorCode | 'network_error';

export interface ClientError {
  code: ClientErrorCode;
  status: number;
  details?: unknown;
}

export const API_BASE = '/api/v1';

/** Normalises anything an HTTP call can throw into { code, status }. */
export function toClientError(error: unknown): ClientError {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return { code: 'network_error', status: 0 };
    }
    const body = apiErrorSchema.safeParse(error.error);
    if (body.success) {
      return {
        code: body.data.code,
        status: error.status,
        details: body.data.details,
      };
    }
    return {
      code: error.status >= 500 ? 'internal_error' : 'bad_request',
      status: error.status,
    };
  }
  return { code: 'internal_error', status: 0 };
}

export function isClientError(value: unknown): value is ClientError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    'status' in value
  );
}

/** i18n key for an error message shown to the user. */
export function errorMessageKey(code: ClientErrorCode): string {
  return `errors.${code}`;
}
