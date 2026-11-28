import { HttpStatus, type PipeTransform } from '@nestjs/common';
import type { ValidationIssue } from '@consilium/shared';
import type { z } from 'zod';
import { ApiException } from '../errors/api.exception';

/**
 * Validates a request part against a schema from libs/shared.
 * Usage: `@Body(new ZodValidationPipe(loginSchema)) body: LoginDto`.
 * Issues list the field path and rule, never the submitted value.
 */
export class ZodValidationPipe<
  TSchema extends z.ZodType,
> implements PipeTransform<unknown, z.infer<TSchema>> {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.infer<TSchema> {
    const result = this.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }
    const details: ValidationIssue[] = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      code: issue.code,
      message: issue.message,
    }));
    throw new ApiException(
      HttpStatus.BAD_REQUEST,
      'validation_failed',
      'Request validation failed',
      details,
    );
  }
}
