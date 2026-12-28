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
