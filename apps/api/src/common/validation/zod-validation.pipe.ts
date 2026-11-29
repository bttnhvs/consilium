import { HttpStatus, type PipeTransform } from '@nestjs/common';
import type { ValidationIssue } from '@consilium/shared';
import { type $ZodType, type output, safeParse } from 'zod/v4/core';
import { ApiException } from '../errors/api.exception';

/**
 * Validates a request part against a schema from libs/shared.
 * Usage: `@Body(new ZodValidationPipe(loginSchema)) body: LoginDto`.
 * Accepts both zod/mini (libs/shared) and classic zod schemas.
 * Issues list the field path and rule, never the submitted value.
 */
export class ZodValidationPipe<
  TSchema extends $ZodType,
> implements PipeTransform<unknown, output<TSchema>> {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): output<TSchema> {
    const result = safeParse(this.schema, value);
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
