import { HttpStatus, NotFoundException } from '@nestjs/common';
import { ApiException } from './api.exception';
import { toApiError } from './api-exception.filter';

describe('toApiError', () => {
  it('passes an ApiException through unchanged', () => {
    const error = new ApiException(
      HttpStatus.CONFLICT,
      'conflict',
      'Email already registered',
    );
    expect(toApiError(error)).toEqual({
      status: 409,
      body: { code: 'conflict', message: 'Email already registered' },
    });
  });

  it('maps a built-in Nest exception to a code with a generic message', () => {
    expect(
      toApiError(new NotFoundException('Cannot GET /api/v1/search?q=tsh')),
    ).toEqual({
      status: 404,
      body: { code: 'not_found', message: 'Not found' },
    });
  });

  it('hides the message of an unexpected error', () => {
    const result = toApiError(
      new Error('duplicate key value: jane@example.com'),
    );
    expect(result.status).toBe(500);
    expect(result.body).toEqual({
      code: 'internal_error',
      message: 'Internal server error',
    });
  });

  it('handles non-Error throws', () => {
    expect(toApiError('boom').body.code).toBe('internal_error');
  });
});
