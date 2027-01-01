import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DiskStorage } from './disk-storage';

describe('DiskStorage', () => {
  const root = mkdtempSync(join(tmpdir(), 'disk-'));
  const storage = new DiskStorage(root, Buffer.alloc(32, 7).toString('base64'));
  afterAll(() => rmSync(root, { recursive: true }));

  it('keeps files encrypted and gives them back', async () => {
    await storage.put('users/a/x.pdf', Buffer.from('kitalált lelet'));
    expect(readFileSync(join(root, 'users/a/x.pdf')).includes('lelet')).toBe(
      false,
    );
    expect((await storage.get('users/a/x.pdf')).toString()).toBe(
      'kitalált lelet',
    );
  });

  it('deletes what is under a prefix only', async () => {
    await storage.put('users/b/1.pdf', Buffer.from('1'));
    await storage.put('users/b/deep/2.pdf', Buffer.from('2'));
    expect(await storage.deleteAll('users/b/')).toBe(2);
    await expect(storage.get('users/b/1.pdf')).rejects.toThrow();
    await expect(storage.get('users/a/x.pdf')).resolves.toBeDefined();
    expect(await storage.deleteAll('users/nobody/')).toBe(0);
  });

  it('stays inside its folder', async () => {
    await expect(storage.get('../secret')).rejects.toThrow('outside');
  });
});
