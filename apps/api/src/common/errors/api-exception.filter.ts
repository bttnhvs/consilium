import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiError, ApiErrorCode } from '@consilium/shared';
import type { Response } from 'express';
import { ApiException } from './api.exception';

const codeByStatus: Partial<Record<number, ApiErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'bad_request',
  [HttpStatus.UNAUTHORIZED]: 'unauthorized',
  [HttpStatus.FORBIDDEN]: 'forbidden',
  [HttpStatus.NOT_FOUND]: 'not_found',
  [HttpStatus.CONFLICT]: 'conflict',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'payload_too_large',
  [HttpStatus.TOO_MANY_REQUESTS]: 'rate_limited',
};

/**
 * Generic messages for framework exceptions. Their own messages can echo
 * the request URL (and its query, e.g. a search term), so they are replaced.
 */
const messageByCode: Record<ApiErrorCode, string> = {
  bad_request: 'Bad request',
  validation_failed: 'Request validation failed',
  unauthorized: 'Not signed in',
  invalid_credentials: 'Invalid email or password',
  invalid_password: 'Wrong password',
  forbidden: 'Not allowed',
  not_found: 'Not found',
  conflict: 'Conflict',
  email_taken: 'Email already registered',
  payload_too_large: 'Payload too large',
  unsupported_file: 'Unsupported file',
  too_many_pages: 'Too many pages',
  consent_required: 'AI consent required',
  demo_read_only: 'The demo is read-only',
  rate_limited: 'Too many requests',
  question_limit: 'Daily question limit reached',
  ai_unavailable: 'AI service unavailable',
  internal_error: 'Internal server error',
};

/** Turns any thrown value into a status code and the shared error body. */
export function toApiError(exception: unknown): {
  status: number;
  body: ApiError;
} {
  if (exception instanceof ApiException) {
    return { status: exception.getStatus(), body: exception.body };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const code =
      codeByStatus[status] ??
      (status >= 500 ? 'internal_error' : 'bad_request');
    return { status, body: { code, message: messageByCode[code] } };
  }
  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    body: { code: 'internal_error', message: messageByCode.internal_error },
  };
}

/**
 * Global filter: every error leaves the API in one shape. Unexpected errors
 * are logged by name and stack only; their message can contain user data
 * (for example a SQL parameter), so it is not logged and not returned.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = toApiError(exception);

    if (status >= 500) {
      const name =
        exception instanceof Error ? exception.name : typeof exception;
      const frames =
        exception instanceof Error
          ? exception.stack?.split('\n').slice(1).join('\n')
          : undefined;
      this.logger.error({ errorName: name, status, frames }, 'Unhandled error');
    }

    response.status(status).json(body);
  }
}
