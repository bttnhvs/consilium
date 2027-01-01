import { createHash } from 'node:crypto';
import type { Locale } from '@consilium/shared';

/** The same id at every seeding: recorded answers point at documents. */
export function demoId(locale: Locale, name: string): string {
  const hex = createHash('sha256')
    .update(`demo:${locale}:${name}`)
    .digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

/** One patient in each language: the same story, in the visitor's words. */
export const demoUserId = (locale: Locale): string => demoId(locale, 'user');
