import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiError, ApiErrorCode } from '@consilium/shared';

/**
 * Throw this from services for expected failures. The global filter sends
 * the body as-is, so the client always receives { code, message, details? }.
 */
export class ApiException extends HttpException {
  constructor(
    status: HttpStatus,
    code: ApiErrorCode,
    message: string,
    details?: unknown,
  ) {
    const body: ApiError =
      details === undefined ? { code, message } : { code, message, details };
    super(body, status);
  }

  get body(): ApiError {
    return this.getResponse() as ApiError;
  }
}
