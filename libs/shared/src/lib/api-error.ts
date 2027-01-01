// zod/mini keeps the browser bundle small: only the validators used here
// are included. The API may use classic `zod`; both share zod/v4/core.
import * as z from 'zod/mini';

/**
 * Machine-readable error codes. The web app maps each code to an i18n key,
 * so the `message` field is for developers and logs, not for display.
 */
export const apiErrorCodes = [
  'bad_request',
  'validation_failed',
  'unauthorized',
  'invalid_credentials',
  'invalid_password',
  'forbidden',
  'not_found',
  'conflict',
  'email_taken',
  'payload_too_large',
  'unsupported_file',
  'too_many_pages',
  'consent_required',
  'demo_read_only',
  'rate_limited',
  'question_limit',
  'ai_unavailable',
  'internal_error',
] as const;

export const apiErrorCodeSchema = z.enum(apiErrorCodes);
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

/** One validation problem. Never carries the submitted value. */
export const validationIssueSchema = z.object({
  path: z.string(),
  code: z.string(),
  message: z.string(),
});
export type ValidationIssue = z.infer<typeof validationIssueSchema>;

/** The single error shape every API endpoint returns. */
export const apiErrorSchema = z.object({
  code: apiErrorCodeSchema,
  message: z.string(),
  details: z.optional(z.unknown()),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
