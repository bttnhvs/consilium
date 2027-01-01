/**
 * Two letters for the account avatar. There is no name in the data model,
 * so they come from the email's local part: "eszter.szabo@…" -> "ES".
 */
export function userInitials(email: string | null | undefined): string {
  const local = (email ?? '').split('@')[0] ?? '';
  const parts = local.split(/[\s._\-+]+/).filter((p) => /\p{L}/u.test(p));
  const letters =
    parts.length >= 2
      ? [parts[0]?.[0], parts[1]?.[0]]
      : [...(parts[0] ?? '').replace(/[^\p{L}]/gu, '')].slice(0, 2);
  const initials = letters.filter(Boolean).join('').toUpperCase();
  return initials || '?';
}
