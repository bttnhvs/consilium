import { type $ZodType, toJSONSchema } from 'zod/v4/core';

/**
 * JSON Schema keywords Gemini accepts in responseJsonSchema (SDK type docs).
 * Number bounds are left out on purpose: Zod adds safe-integer limits. The
 * answer is validated with the full Zod schema afterwards either way.
 */
const KEPT = new Set([
  'type',
  'format',
  'title',
  'description',
  'enum',
  'items',
  'anyOf',
  'properties',
  'additionalProperties',
  'required',
]);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function simplify(node: unknown): unknown {
  if (!isObject(node)) return node;
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (!KEPT.has(key)) continue;
    if (key === 'properties' && isObject(value)) {
      // Keys here are field names, not keywords: keep them all.
      result[key] = Object.fromEntries(
        Object.entries(value).map(([name, child]) => [name, simplify(child)]),
      );
    } else if (key === 'anyOf' && Array.isArray(value)) {
      result[key] = value.map(simplify);
    } else {
      result[key] = simplify(value);
    }
  }
  return result;
}

export function geminiSchema(schema: $ZodType): unknown {
  return simplify(toJSONSchema(schema, { reused: 'inline' }));
}
