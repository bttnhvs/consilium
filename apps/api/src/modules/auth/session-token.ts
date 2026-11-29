import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions } from 'express';

/** 256 bits from the OS CSPRNG, URL-safe. Only the client ever sees it. */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What the sessions table stores. SHA-256 is enough: the input is random. */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * In production the __Host- prefix makes the browser refuse the cookie
 * unless it is Secure, host-only and path=/.
 */
export function sessionCookieName(production: boolean): string {
  return production ? '__Host-consilium_session' : 'consilium_session';
}

export function sessionCookieOptions(
  production: boolean,
  expiresAt: Date,
): CookieOptions {
  return {
    httpOnly: true,
    secure: production,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  };
}
