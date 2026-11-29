import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * At-rest encryption for stored files (docs/ARCHITECTURE.md, Biztonság).
 *
 * Layout: "CNS1" (format/key version) | 12-byte IV | 16-byte GCM tag | ciphertext.
 * GCM authenticates the content, so a changed or truncated object fails to
 * decrypt instead of returning wrong bytes. A fresh random IV per file means
 * the same document uploaded twice produces different ciphertexts.
 */
const MAGIC = Buffer.from('CNS1', 'ascii');
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = MAGIC.length + IV_BYTES + TAG_BYTES;

export class FileDecryptionError extends Error {
  constructor() {
    super('Stored file could not be decrypted');
    this.name = 'FileDecryptionError';
  }
}

/** Parses a base64 key and insists on 32 bytes (AES-256). */
export function parseEncryptionKey(base64: string): Buffer {
  const key = Buffer.from(base64, 'base64');
  if (key.length !== 32) {
    throw new Error('FILE_ENCRYPTION_KEY must be 32 bytes, base64-encoded');
  }
  return key;
}

export function encryptFile(plain: Buffer, key: Buffer): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]);
}

export function decryptFile(stored: Buffer, key: Buffer): Buffer {
  if (
    stored.length < HEADER_BYTES ||
    !stored.subarray(0, MAGIC.length).equals(MAGIC)
  ) {
    throw new FileDecryptionError();
  }
  const iv = stored.subarray(MAGIC.length, MAGIC.length + IV_BYTES);
  const tag = stored.subarray(MAGIC.length + IV_BYTES, HEADER_BYTES);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(stored.subarray(HEADER_BYTES)),
      decipher.final(),
    ]);
  } catch {
    throw new FileDecryptionError();
  }
}
