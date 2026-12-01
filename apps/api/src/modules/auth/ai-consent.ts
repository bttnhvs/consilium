import type { AiProvider } from '@consilium/shared';
import type { UserRow } from '../../db/schema';

/** When the user agreed to the given provider, or null if they did not. */
export function consentAt(
  row: Pick<UserRow, 'aiConsentAt' | 'aiConsentProvider'>,
  provider: AiProvider,
): Date | null {
  return row.aiConsentProvider === provider ? row.aiConsentAt : null;
}
