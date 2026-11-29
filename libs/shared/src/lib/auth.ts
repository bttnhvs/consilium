import { z } from 'zod';

export const locales = ['hu', 'en'] as const;
export const localeSchema = z.enum(locales);
export type Locale = z.infer<typeof localeSchema>;

/** Trimmed and lower-cased before validation, so lookups are case-insensitive. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));

/**
 * NIST SP 800-63B style: length matters, composition rules do not.
 * The upper bound keeps hashing cost predictable.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH)
  .max(PASSWORD_MAX_LENGTH);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  locale: localeSchema,
});
export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  // Not validated against the policy: an old password may predate it.
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginDto = z.infer<typeof loginSchema>;

export const userSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  locale: localeSchema,
  isDemo: z.boolean(),
});
export type UserDto = z.infer<typeof userSchema>;
