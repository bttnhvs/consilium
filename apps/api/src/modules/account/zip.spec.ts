import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { fileName, zip, type ZipEntry } from './zip';

async function* list(entries: ZipEntry[]) {
  yield* entries;
}

async function build(entries: ZipEntry[]): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const part of zip(list(entries), new Date(2027, 0, 2, 3, 4, 6))) {
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}

describe('zip', () => {
  it('points at every entry and keeps its bytes', async () => {
    const pdf = Buffer.from('%PDF-kitalált');
    const json = Buffer.from(JSON.stringify({ név: 'ő'.repeat(200) }));
    const file = await build([
      { name: 'documents/lelet ű.pdf', content: pdf },
      { name: 'data.json', content: json },
    ]);
    const end = file.length - 22;
    expect(file.readUInt16LE(end + 10)).toBe(2);
    let at = file.readUInt32LE(end + 16);
    const found = new Map<string, Buffer>();
    for (let i = 0; i < 2; i++) {
      const size = file.readUInt32LE(at + 20);
      const nameLength = file.readUInt16LE(at + 28);
      const local = file.readUInt32LE(at + 42);
      const name = file.toString('utf8', at + 46, at + 46 + nameLength);
      const start = local + 30 + nameLength;
      const body = file.subarray(start, start + size);
      found.set(
        name,
        file.readUInt16LE(at + 10) === 8 ? inflateRawSync(body) : body,
      );
      at += 46 + nameLength;
    }
    expect(found.get('documents/lelet ű.pdf')).toEqual(pdf);
    expect(found.get('data.json')).toEqual(json);
  });

  it('is accepted by another reader', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    try {
      const path = join(dir, 'a.zip');
      writeFileSync(
        path,
        await build([{ name: 'a/ő.txt', content: Buffer.from('teszt') }]),
      );
      const names = execFileSync('python3', [
        '-c',
        'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; sys.stdout.buffer.write(z.read("a/ő.txt"))',
        path,
      ]);
      expect(names.toString()).toBe('teszt');
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe('fileName', () => {
  it('leaves no path and no empty name', () => {
    expect(fileName('../../etc/passwd')).toBe('etc passwd');
    expect(fileName('Labor: vérkép / vas?')).toBe('Labor vérkép vas');
    expect(fileName('***')).toBe('file');
  });
});
