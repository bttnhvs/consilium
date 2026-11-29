import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { z as zClassic } from 'zod/v4';
import type { $ZodType, output } from 'zod/v4/core';

/**
 * Structured-output format for a schema from libs/shared.
 *
 * The SDK helper is typed for classic `zod` schemas, but at runtime it only
 * uses `toJSONSchema` (from the shared zod/v4 core) and `schema.safeParse`,
 * which zod/mini schemas have too. This adapter keeps the cast in one place;
 * llm-output-format.spec.ts checks that the generated schema is accepted.
 */
export function structuredOutput<T extends $ZodType>(schema: T) {
  return zodOutputFormat(schema as unknown as zClassic.ZodType<output<T>>);
}
