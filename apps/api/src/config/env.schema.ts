import { aiProviders } from '@consilium/shared';
import { z } from 'zod';
import { embeddingProviders } from '../providers/embedding/embedding.types';

/** Optional variable: an empty value in .env counts as unset. */
const optionalText = z.preprocess(
  (v) => (v === '' ? undefined : v),
  z.string().min(1).optional(),
);

/**
 * Values shipped in .env.example so local development works after a copy.
 * They are public, so production refuses to start with them.
 */
export const DEV_ONLY_SECRETS = {
  FILE_ENCRYPTION_KEY: 'JDoCXcQ/TY8zOOdZT4TaBC+2IPHs5MjKUK/TTEgji+M=',
  FILE_URL_SECRET: 'HoaliXFhy9QXXrLZglhRHQv0GlJca95g_iptMzC3sHY',
} as const;

const S3_VARIABLES = [
  'S3_ENDPOINT',
  'S3_BUCKET',
  'S3_ACCESS_KEY',
  'S3_SECRET_KEY',
] as const;

/**
 * Every environment variable the API reads, validated once at startup.
 * A missing or malformed value stops the process with a clear message
 * instead of failing later inside a request.
 */
export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    // Not PORT: the Angular dev server also reads PORT, and Nx loads .env into every task.
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3100),
    /**
     * on: the public read-only demo (docs/ARCHITECTURE.md, Demó mód): a
     * fixed day, no accounts, files on the local disk. record: only the
     * fixed day, for making the recordings.
     */
    DEMO_MODE: z.enum(['off', 'on', 'record']).default('off'),
    /** Link to the source code on the start page of the demo. */
    SOURCE_URL: z.preprocess(
      (v) => (v === '' ? undefined : v),
      z.url({ protocol: /^https$/ }).optional(),
    ),
    /** Folder of the built web app, when the API hands it out (release). */
    WEB_DIST: z.string().min(1).optional(),
    /** How many proxies stand before the API; 0 when none. */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    WEB_ORIGIN: z.url().default('http://localhost:4320'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Sliding session lifetime: each use extends it by this many days. */
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
    /** Login/register attempts per minute per IP. Raised only for e2e runs. */
    AUTH_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
    /** Questions to the agents per user and day; failed ones do not count. */
    DAILY_QUESTION_LIMIT: z.coerce.number().int().min(0).default(20),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    /**
     * inline: the API process also runs background jobs (local default).
     * off: API only; run the worker entry point separately (production).
     */
    WORKER_MODE: z.enum(['inline', 'off']).default('inline'),

    /** Model vendor; fake returns canned data and is refused in production. */
    LLM_PROVIDER: z.enum(aiProviders).default('gemini'),
    /** Gemini calls per minute and model; 0: no limit (paid keys). */
    LLM_REQUESTS_PER_MINUTE: z.coerce.number().int().min(0).default(15),
    // Keys are optional so the app starts without them; processing then
    // fails with a readable "AI unavailable" reason.
    GEMINI_API_KEY: optionalText,
    ANTHROPIC_API_KEY: optionalText,
    /** Model IDs per tier; never hardcoded (CLAUDE.md). */
    LLM_MODEL_FAST: optionalText,
    LLM_MODEL_STANDARD: optionalText,
    LLM_MODEL_DEEP: optionalText,

    /**
     * Embedding vendor for search. Unset: follows LLM_PROVIDER (Claude has
     * no embeddings, so anthropic pairs with gemini).
     */
    EMBEDDING_PROVIDER: z.preprocess(
      (v) => (v === '' ? undefined : v),
      z.enum(embeddingProviders).optional(),
    ),
    EMBEDDING_MODEL: optionalText,

    // Object storage (S3-compatible); the demo needs none.
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().min(1).default('us-east-1'),
    S3_BUCKET: z.string().min(3).optional(),
    S3_ACCESS_KEY: z.string().min(1).optional(),
    S3_SECRET_KEY: z.string().min(1).optional(),
    /** AES-256 key for files at rest, 32 bytes base64 (openssl rand -base64 32). */
    FILE_ENCRYPTION_KEY: z
      .string()
      .refine((v) => Buffer.from(v, 'base64').length === 32),
    /** HMAC secret for short-lived file links (openssl rand -base64 32). */
    FILE_URL_SECRET: z.string().min(32),
  })
  .superRefine((env, ctx) => {
    for (const name of S3_VARIABLES) {
      if (env.DEMO_MODE !== 'on' && !env[name]) {
        ctx.addIssue({ code: 'custom', path: [name], message: 'required' });
      }
    }
    if (env.NODE_ENV !== 'production') {
      return;
    }
    if (env.LLM_PROVIDER === 'fake') {
      ctx.addIssue({
        code: 'custom',
        path: ['LLM_PROVIDER'],
        message: 'dev-only value',
      });
    }
    if (env.EMBEDDING_PROVIDER === 'fake') {
      ctx.addIssue({
        code: 'custom',
        path: ['EMBEDDING_PROVIDER'],
        message: 'dev-only value',
      });
    }
    for (const [name, devValue] of Object.entries(DEV_ONLY_SECRETS)) {
      if (env[name as keyof typeof DEV_ONLY_SECRETS] === devValue) {
        ctx.addIssue({
          code: 'custom',
          path: [name],
          message: 'dev-only value',
        });
      }
    }
  })
  .transform((env) => ({
    ...env,
    EMBEDDING_PROVIDER:
      env.EMBEDDING_PROVIDER ??
      (env.LLM_PROVIDER === 'fake' ? ('fake' as const) : ('gemini' as const)),
  }));

export type Env = z.infer<typeof envSchema>;

export class InvalidEnvError extends Error {
  constructor(readonly variables: string[]) {
    super(`Invalid or missing environment variables: ${variables.join(', ')}`);
    this.name = 'InvalidEnvError';
  }
}

/** Parses the environment. Reports variable names only, never their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const names = [
      ...new Set(result.error.issues.map((issue) => issue.path.join('.'))),
    ];
    throw new InvalidEnvError(names);
  }
  return result.data;
}
