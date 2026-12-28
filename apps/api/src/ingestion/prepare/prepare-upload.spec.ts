import { PDFDocument } from '@cantoo/pdf-lib';
import sharp from 'sharp';
import {
  cleanOriginalName,
  detectKind,
  MAX_IMAGE_SIDE,
  normalizeImage,
  prepareUpload,
  UploadRejectedError,
} from './prepare-upload';

/** Generated test images: no real photos or documents in tests. */
async function makeJpeg(width: number, height: number, orientation?: number) {
  const image = sharp({
    create: { width, height, channels: 3, background: '#e9eeeb' },
  }).jpeg();
  return orientation
    ? image.withMetadata({ orientation }).toBuffer()
    : image.toBuffer();
}

async function makePdf(pages: number) {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    pdf.addPage([595, 842]);
  }
  return Buffer.from(await pdf.save());
}

async function rejection(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof UploadRejectedError) return error.reason;
    throw error;
  }
  throw new Error('expected a rejection');
}

describe('detectKind', () => {
  it('reads the type from the bytes, not the name', async () => {
    expect(await detectKind(await makePdf(1))).toBe('pdf');
    expect(await detectKind(await makeJpeg(10, 10))).toBe('jpeg');
    expect(await detectKind(Buffer.from('<html>not a pdf</html>'))).toBeNull();
  });
});

describe('normalizeImage', () => {
  it('limits the long side to 2000 px and keeps the aspect ratio', async () => {
    const out = await normalizeImage(await makeJpeg(4000, 3000), 'jpeg');
    const meta = await sharp(out).metadata();
    expect(meta.width).toBe(MAX_IMAGE_SIDE);
    expect(meta.height).toBe(1500);
    expect(meta.format).toBe('jpeg');
    // A 12-megapixel image takes seconds on a busy machine.
  }, 20_000);

  it('applies the EXIF orientation (phone held upright)', async () => {
    // Orientation 6: stored landscape, displayed rotated 90°.
    const out = await normalizeImage(await makeJpeg(400, 300, 6), 'jpeg');
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([300, 400]);
    expect(meta.orientation).toBeUndefined();
  });

  it('does not enlarge small images', async () => {
    const out = await normalizeImage(await makeJpeg(800, 600), 'jpeg');
    expect((await sharp(out).metadata()).width).toBe(800);
  });
});

describe('prepareUpload', () => {
  it('passes a PDF through with its page count', async () => {
    const pdf = await makePdf(3);
    const prepared = await prepareUpload([
      { buffer: pdf, originalName: 'lelet.pdf' },
    ]);
    expect(prepared.pdf).toBe(pdf);
    expect(prepared.pageCount).toBe(3);
    expect(prepared.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('assembles photos into one PDF, one page each, in order', async () => {
    const photos = [await makeJpeg(1200, 1600), await makeJpeg(1600, 1200)];
    const prepared = await prepareUpload(
      photos.map((buffer, i) => ({ buffer, originalName: `oldal-${i}.jpg` })),
    );
    const pdf = await PDFDocument.load(prepared.pdf);
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getPage(0).getSize()).toEqual({ width: 1200, height: 1600 });
    expect(pdf.getPage(1).getSize()).toEqual({ width: 1600, height: 1200 });
    expect(prepared.originalName).toBe('oldal-0.jpg');
  });

  it('hashes photo sets by content and order', async () => {
    const a = await makeJpeg(100, 100);
    const b = await makeJpeg(120, 100);
    const ab = await prepareUpload([
      { buffer: a, originalName: 'a' },
      { buffer: b, originalName: 'b' },
    ]);
    const abAgain = await prepareUpload([
      { buffer: a, originalName: 'x' },
      { buffer: b, originalName: 'y' },
    ]);
    const ba = await prepareUpload([
      { buffer: b, originalName: 'b' },
      { buffer: a, originalName: 'a' },
    ]);
    expect(abAgain.sha256).toBe(ab.sha256);
    expect(ba.sha256).not.toBe(ab.sha256);
  });

  it('rejects unsupported, mixed, empty and oversized uploads', async () => {
    const pdf = await makePdf(1);
    const jpeg = await makeJpeg(10, 10);
    expect(
      await rejection(
        prepareUpload([
          { buffer: Buffer.from('MZ fake exe'), originalName: 'x.pdf' },
        ]),
      ),
    ).toBe('unsupported_file');
    expect(
      await rejection(
        prepareUpload([
          { buffer: pdf, originalName: 'a.pdf' },
          { buffer: jpeg, originalName: 'b.jpg' },
        ]),
      ),
    ).toBe('mixed_upload');
    expect(await rejection(prepareUpload([]))).toBe('empty_upload');
    expect(
      await rejection(
        prepareUpload([
          { buffer: await makePdf(41), originalName: 'long.pdf' },
        ]),
      ),
    ).toBe('too_many_pages');
  });
});

describe('cleanOriginalName', () => {
  it('strips paths and control characters', () => {
    expect(cleanOriginalName('C:\\Users\\x\\labor 2026.pdf')).toBe(
      'labor 2026.pdf',
    );
    expect(cleanOriginalName('../../etc/passwd')).toBe('passwd');
    expect(cleanOriginalName('a\u0000b\nc.pdf')).toBe('abc.pdf');
    expect(cleanOriginalName('')).toBe('document');
  });
});
