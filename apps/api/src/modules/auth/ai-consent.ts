import { AI_CONSENT_VERSION, type AiProvider } from '@consilium/shared';
import type { UserRow } from '../../db/schema';

export type ConsentColumns = Pick<
  UserRow,
  'aiConsentAt' | 'aiConsentProvider' | 'aiConsentVersion'
>;

/** When the user agreed to the given provider and the current text, or null. */
export function consentAt(
  row: ConsentColumns,
  provider: AiProvider,
): Date | null {
  return row.aiConsentProvider === provider &&
    row.aiConsentVersion === AI_CONSENT_VERSION
    ? row.aiConsentAt
    : null;
}

/** The user agreed to the same provider, but to an older text. */
export const consentOutdated = (
  row: ConsentColumns,
  provider: AiProvider,
): boolean =>
  row.aiConsentAt !== null &&
  row.aiConsentProvider === provider &&
  row.aiConsentVersion !== AI_CONSENT_VERSION;
