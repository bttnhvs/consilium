import { z } from 'zod';

/**
 * Every environment variable the API reads, validated once at startup.
 * A missing or malformed value stops the process with a clear message
 * instead of failing later inside a request.
 */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  // Not PORT: the Angular dev server also reads PORT, and Nx loads .env into every task.
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  WEB_ORIGIN: z.url().default('http://localhost:4200'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Sliding session lifetime: each use extends it by this many days. */
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  /** Login/register attempts per minute per IP. Raised only for e2e runs. */
  AUTH_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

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
