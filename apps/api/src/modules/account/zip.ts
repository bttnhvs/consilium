import { crc32, deflateRawSync } from 'node:zlib';

export interface ZipEntry {
  /** Forward slashes, relative. */
  name: string;
  content: Buffer;
}

const UTF8_NAMES = 0x0800;
const VERSION = 20;
const STORED = 0;
const DEFLATED = 8;
/** The classic format counts in 32 bits. */
const MAX_BYTES = 0xffffffff;
const MAX_ENTRIES = 0xffff;

/** PDF and JPEG are compressed already. */
const isText = (name: string) => /\.(json|csv|txt)$/.test(name);

function dosTime(at: Date): { time: number; date: number } {
  return {
    time:
      (at.getHours() << 11) |
      (at.getMinutes() << 5) |
      Math.floor(at.getSeconds() / 2),
    date:
      ((at.getFullYear() - 1980) << 9) |
      ((at.getMonth() + 1) << 5) |
      at.getDate(),
  };
}

/**
 * A ZIP written entry by entry, so only one file is in memory at a time.
 * Small enough to own; it saves a dependency.
 */
export async function* zip(
  entries: AsyncIterable<ZipEntry>,
  at: Date,
): AsyncGenerator<Buffer> {
  const { time, date } = dosTime(at);
  const directory: Buffer[] = [];
  let offset = 0;

  for await (const { name, content } of entries) {
    const method = isText(name) ? DEFLATED : STORED;
    const body = method === DEFLATED ? deflateRawSync(content) : content;
    const path = Buffer.from(name, 'utf8');
    // The part both headers share.
    const common = Buffer.alloc(26);
    common.writeUInt16LE(VERSION, 0);
    common.writeUInt16LE(UTF8_NAMES, 2);
    common.writeUInt16LE(method, 4);
    common.writeUInt16LE(time, 6);
    common.writeUInt16LE(date, 8);
    common.writeUInt32LE(crc32(content), 10);
    common.writeUInt32LE(body.length, 14);
    common.writeUInt32LE(content.length, 18);
    common.writeUInt16LE(path.length, 22);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(VERSION, 4);
    common.copy(central, 6);
    central.writeUInt32LE(offset, 42);
    directory.push(central, path);

    const local = Buffer.concat([Buffer.from('PK\x03\x04'), common, path]);
    offset += local.length + body.length;
    if (offset > MAX_BYTES || directory.length / 2 > MAX_ENTRIES) {
      throw new Error('Export too large');
    }
    yield local;
    yield body;
  }

  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(directory.length / 2, 8);
  end.writeUInt16LE(directory.length / 2, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  yield central;
  yield end;
}

/** A title as a file name that every system accepts. */
export const fileName = (title: string): string =>
  title
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '')
    .slice(0, 80)
    .trim() || 'file';
