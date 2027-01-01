import { HttpStatus } from '@nestjs/common';
import { ApiException } from './api.exception';

/** The row, or 404: also when it belongs to someone else. */
export function found<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');
  }
  return value;
}
