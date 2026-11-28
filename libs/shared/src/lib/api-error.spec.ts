import { apiErrorSchema } from './api-error';

describe('apiErrorSchema', () => {
  it('accepts the error shape with and without details', () => {
    expect(
      apiErrorSchema.safeParse({ code: 'not_found', message: 'x' }).success,
    ).toBe(true);
    expect(
      apiErrorSchema.safeParse({
        code: 'validation_failed',
        message: 'x',
        details: [],
      }).success,
    ).toBe(true);
  });

  it('rejects unknown codes', () => {
    expect(
      apiErrorSchema.safeParse({ code: 'teapot', message: 'x' }).success,
    ).toBe(false);
  });
});
