import { HttpErrorResponse } from '@angular/common/http';
import { toClientError } from './api-error';

describe('toClientError', () => {
  it('reads the API error shape', () => {
    const error = new HttpErrorResponse({
      status: 401,
      error: {
        code: 'invalid_credentials',
        message: 'Invalid email or password',
      },
    });
    expect(toClientError(error)).toEqual({
      code: 'invalid_credentials',
      status: 401,
      details: undefined,
    });
  });

  it('treats status 0 as a network error', () => {
    expect(toClientError(new HttpErrorResponse({ status: 0 })).code).toBe(
      'network_error',
    );
  });

  it('falls back by status when the body is not ours (e.g. a proxy page)', () => {
    expect(
      toClientError(new HttpErrorResponse({ status: 502, error: '<html>' }))
        .code,
    ).toBe('internal_error');
    expect(
      toClientError(new HttpErrorResponse({ status: 404, error: null })).code,
    ).toBe('bad_request');
  });

  it('handles non-HTTP errors', () => {
    expect(toClientError(new Error('boom')).code).toBe('internal_error');
  });
});
