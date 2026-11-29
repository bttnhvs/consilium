import { randomBytes } from 'node:crypto';
import {
  decryptFile,
  encryptFile,
  FileDecryptionError,
  parseEncryptionKey,
} from './file-crypto';
import { createFileToken, verifyFileToken } from './signed-url';

const key = randomBytes(32);

describe('file encryption', () => {
  it('round-trips and never stores plaintext', () => {
    const plain = Buffer.from('%PDF-1.7 fictional lab report');
    const stored = encryptFile(plain, key);
    expect(stored.includes(plain)).toBe(false);
    expect(decryptFile(stored, key)).toEqual(plain);
  });

  it('uses a fresh IV, so equal files encrypt differently', () => {
    const plain = Buffer.from('same');
    expect(encryptFile(plain, key)).not.toEqual(encryptFile(plain, key));
  });

  it('detects tampering, truncation and the wrong key', () => {
    const stored = encryptFile(Buffer.from('content'), key);
    const flipped = Buffer.from(stored);
    const last = flipped.length - 1;
    flipped.writeUInt8(flipped.readUInt8(last) ^ 1, last);
    expect(() => decryptFile(flipped, key)).toThrow(FileDecryptionError);
    expect(() => decryptFile(stored.subarray(0, 10), key)).toThrow(
      FileDecryptionError,
    );
    expect(() => decryptFile(stored, randomBytes(32))).toThrow(
      FileDecryptionError,
    );
  });

  it('requires a 32-byte key', () => {
    expect(() =>
      parseEncryptionKey(randomBytes(16).toString('base64')),
    ).toThrow();
    expect(parseEncryptionKey(key.toString('base64'))).toEqual(key);
  });
});

describe('signed file links', () => {
  const secret = 'test-secret-that-is-long-enough-123456';
  const claims = { userId: 'user-1', documentId: 'doc-1', expires: 1_000 };

  it('accepts a valid token before it expires', () => {
    const token = createFileToken(claims, secret);
    expect(verifyFileToken(token, 'doc-1', secret, 999)).toBe('user-1');
  });

  it('rejects an expired token', () => {
    const token = createFileToken(claims, secret);
    expect(verifyFileToken(token, 'doc-1', secret, 1_001)).toBeNull();
  });

  it('rejects a token for another document or with another secret', () => {
    const token = createFileToken(claims, secret);
    expect(verifyFileToken(token, 'doc-2', secret, 999)).toBeNull();
    expect(verifyFileToken(token, 'doc-1', `${secret}x`, 999)).toBeNull();
  });

  it('rejects a token whose user or expiry was edited', () => {
    const token = createFileToken(claims, secret);
    const [, signature] = token.split('.');
    const forged = `${Buffer.from('user-2.1000').toString('base64url')}.${signature}`;
    const extended = `${Buffer.from('user-1.9999').toString('base64url')}.${signature}`;
    expect(verifyFileToken(forged, 'doc-1', secret, 999)).toBeNull();
    expect(verifyFileToken(extended, 'doc-1', secret, 999)).toBeNull();
    expect(verifyFileToken('garbage', 'doc-1', secret, 999)).toBeNull();
  });
});
