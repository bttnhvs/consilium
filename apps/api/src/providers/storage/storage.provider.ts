/**
 * Object storage for user files. Everything passes through AES-256-GCM
 * before it leaves the process, so the storage provider (RustFS locally,
 * R2 in production) only ever holds ciphertext.
 */
export abstract class StorageProvider {
  abstract put(key: string, content: Buffer): Promise<void>;
  abstract get(key: string): Promise<Buffer>;
  abstract delete(key: string): Promise<void>;
  /** Deletes everything under a prefix; returns how many files. */
  abstract deleteAll(prefix: string): Promise<number>;
}

/** Where every file of a user is. */
export const userFilesPrefix = (userId: string): string => `users/${userId}/`;

/** Keys never contain user-supplied names (docs/ARCHITECTURE.md). */
export function documentFileKey(userId: string, documentId: string): string {
  return `${userFilesPrefix(userId)}documents/${documentId}/original.pdf`;
}

/** A photo of the photo diary, whole or small. */
export function photoFileKey(
  userId: string,
  photoId: string,
  size: 'full' | 'thumb',
): string {
  return `${userFilesPrefix(userId)}photos/${photoId}/${size}.jpg`;
}
