import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';
import { decryptFile, encryptFile, parseEncryptionKey } from './file-crypto';
import { StorageProvider } from './storage.provider';

/**
 * Files on the local disk, encrypted like in the object storage. For the
 * demo, whose few files come with the app and are copied at every start.
 */
export class DiskStorage extends StorageProvider {
  private readonly key: Buffer;

  constructor(
    private readonly root: string,
    encryptionKey: string,
  ) {
    super();
    this.key = parseEncryptionKey(encryptionKey);
  }

  async put(key: string, content: Buffer): Promise<void> {
    const path = this.pathOf(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, encryptFile(content, this.key));
  }

  async get(key: string): Promise<Buffer> {
    return decryptFile(await readFile(this.pathOf(key)), this.key);
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }

  async deleteAll(prefix: string): Promise<number> {
    const folder = this.pathOf(prefix);
    const files = await readdir(folder, {
      recursive: true,
      withFileTypes: true,
    }).catch(() => []);
    await rm(folder, { recursive: true, force: true });
    return files.filter((file) => file.isFile()).length;
  }

  private pathOf(key: string): string {
    const path = join(this.root, key);
    if (!path.startsWith(this.root + sep)) {
      throw new Error('Key outside the storage');
    }
    return path;
  }
}
