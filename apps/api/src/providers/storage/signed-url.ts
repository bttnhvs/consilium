import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Short-lived links to a decrypted file. Stored objects are encrypted with
 * our key, so an S3 presigned URL would hand out ciphertext; instead the
 * link points at the API, which checks this signature, decrypts and streams.
 * The signature binds user, document and expiry, so a link cannot be
 * reused for another document or after it expires.
 */
export const FILE_URL_TTL_SECONDS = 5 * 60;

export interface FileLinkClaims {
  userId: string;
  documentId: string;
  /** Unix seconds. */
  expires: number;
}

function sign(claims: FileLinkClaims, secret: string): string {
  return createHmac('sha256', secret)
    .update(`${claims.userId}.${claims.documentId}.${claims.expires}`)
    .digest('base64url');
}

/** Opaque token: base64url(userId.expires).signature */
export function createFileToken(
  claims: FileLinkClaims,
  secret: string,
): string {
  const payload = Buffer.from(`${claims.userId}.${claims.expires}`).toString(
    'base64url',
  );
  return `${payload}.${sign(claims, secret)}`;
}

/** Returns the userId when the token is valid for this document now. */
export function verifyFileToken(
  token: string,
  documentId: string,
  secret: string,
  nowSeconds: number,
): string | null {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) {
    return null;
  }
  const [userId, expiresText] = Buffer.from(payload, 'base64url')
    .toString('utf8')
    .split('.');
  const expires = Number(expiresText);
  if (!userId || !Number.isInteger(expires) || expires < nowSeconds) {
    return null;
  }
  const expected = Buffer.from(sign({ userId, documentId, expires }, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return null;
  }
  return userId;
}
