/**
 * Only same-app paths are accepted after login. Anything else (absolute
 * URLs, protocol-relative //host, backslash tricks) falls back to "/", so
 * the login page cannot be used as an open redirect.
 */
export function safeReturnUrl(value: string | null | undefined): string {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return '/';
  }
  if (value.startsWith('/login') || value.startsWith('/register')) {
    return '/';
  }
  return value;
}
