import { z } from 'zod';
import { ApiException } from '../errors/api.exception';
import { ZodValidationPipe } from './zod-validation.pipe';

const schema = z.object({ email: z.email(), age: z.number().int() });

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(schema);

  it('returns the parsed value', () => {
    expect(pipe.transform({ email: 'a@example.com', age: 30 })).toEqual({
      email: 'a@example.com',
      age: 30,
    });
  });

  it('throws validation_failed with field paths and without the values', () => {
    try {
      pipe.transform({ email: 'not-an-email', age: 1.5 });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiException);
      const body = (error as ApiException).body;
      expect(body.code).toBe('validation_failed');
      expect(JSON.stringify(body)).not.toContain('not-an-email');
      expect(body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: 'email' }),
          expect.objectContaining({ path: 'age' }),
        ]),
      );
    }
  });
});
