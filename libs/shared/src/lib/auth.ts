import * as z from 'zod/mini';

export const locales = ['hu', 'en'] as const;
export const localeSchema = z.enum(locales);
export type Locale = z.infer<typeof localeSchema>;

/** Trimmed and lower-cased before validation, so lookups are case-insensitive. */
export const emailSchema = z.pipe(
  z.string().check(z.trim(), z.toLowerCase()),
  z.email().check(z.maxLength(254)),
);

/**
 * NIST SP 800-63B style: length matters, composition rules do not.
 * The upper bound keeps hashing cost predictable.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const passwordSchema = z
  .string()
  .check(z.minLength(PASSWORD_MIN_LENGTH), z.maxLength(PASSWORD_MAX_LENGTH));

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  locale: localeSchema,
});
export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  // Not validated against the policy: an old password may predate it.
  password: z.string().check(z.minLength(1), z.maxLength(PASSWORD_MAX_LENGTH)),
});
export type LoginDto = z.infer<typeof loginSchema>;

/** Model vendors the API can be configured with (LLM_PROVIDER). */
export const aiProviders = ['gemini', 'anthropic', 'fake'] as const;
export type AiProvider = (typeof aiProviders)[number];

/**
 * Raised when the consent text covers more than before; older consents then
 * no longer count and the user is asked again. 2: questions, conversations
 * and the health profile also go to the AI provider. 4: home measurements too.
 * 5: the symptom diary, the rehabilitation plan and the notes of the photo
 * diary too; never the photos.
 */
export const AI_CONSENT_VERSION = 5;

export const userSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  locale: localeSchema,
  isDemo: z.boolean(),
  /**
   * ISO time of the consent for the currently configured AI provider; null
   * when not given, or given for another provider or an older text.
   */
  aiConsentAt: z.nullable(z.string()),
  /** Agreed to an older text of this provider: says why it is asked again. */
  aiConsentOutdated: z.boolean(),
});
export type UserDto = z.infer<typeof userSchema>;

/** Granting names the provider and text the user was shown. */
export const aiConsentSchema = z.discriminatedUnion('granted', [
  z.object({
    granted: z.literal(true),
    provider: z.enum(aiProviders),
    version: z.int(),
  }),
  z.object({ granted: z.literal(false) }),
]);
export type AiConsentDto = z.infer<typeof aiConsentSchema>;

/** GET /ai/provider: who receives document content, for the consent text. */
export interface AiProviderDto {
  provider: AiProvider;
}
