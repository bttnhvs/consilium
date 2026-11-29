import { createHash } from 'node:crypto';
import { PDFDocument } from '@cantoo/pdf-lib';
import {
  MAX_PAGES_PER_DOCUMENT,
  MAX_PHOTOS_PER_DOCUMENT,
} from '@consilium/shared';
import { fileTypeFromBuffer } from 'file-type';
import decodeHeic from 'heic-decode';
import sharp from 'sharp';

/** Upload kinds, decided from the bytes, never from the name or header. */
export type UploadKind = 'pdf' | 'jpeg' | 'png' | 'heic';

export class UploadRejectedError extends Error {
  constructor(
    readonly reason:
      | 'unsupported_file'
      | 'too_many_pages'
      | 'mixed_upload'
      | 'too_many_photos'
      | 'empty_upload',
  ) {
    super(`Upload rejected: ${reason}`);
    this.name = 'UploadRejectedError';
  }
}

export interface IncomingFile {
  buffer: Buffer;
  originalName: string;
}

export interface PreparedUpload {
  /** Always a PDF: photo sets are assembled into one. */
  pdf: Buffer;
  pageCount: number;
  /** Hash of what the user sent, for duplicate detection. */
  sha256: string;
  originalName: string;
}

/** Long side of a page image after normalisation (docs/ARCHITECTURE.md). */
export const MAX_IMAGE_SIDE = 2000;

export async function detectKind(buffer: Buffer): Promise<UploadKind | null> {
  const type = await fileTypeFromBuffer(buffer);
  switch (type?.mime) {
    case 'application/pdf':
      return 'pdf';
    case 'image/jpeg':
      return 'jpeg';
    case 'image/png':
      return 'png';
    case 'image/heic':
    case 'image/heif':
      return 'heic';
    default:
      return null;
  }
}

/**
 * Phone photo -> upright JPEG, long side at most 2000 px. HEIC is decoded
 * in WebAssembly first because sharp's prebuilt binaries cannot read HEVC.
 */
export async function normalizeImage(
  buffer: Buffer,
  kind: Exclude<UploadKind, 'pdf'>,
): Promise<Buffer> {
  const input =
    kind === 'heic'
      ? await heicToSharp(buffer)
      : sharp(buffer, { failOn: 'error' });
  return input
    .rotate() // apply EXIF orientation, then drop the tag
    .resize({
      width: MAX_IMAGE_SIDE,
      height: MAX_IMAGE_SIDE,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
}

async function heicToSharp(buffer: Buffer) {
  const image = await decodeHeic({ buffer });
  return sharp(Buffer.from(image.data.buffer), {
    raw: { width: image.width, height: image.height, channels: 4 },
  });
}

/** One page per photo, each page the size of its image (72 dpi points). */
export async function assemblePdf(jpegs: Buffer[]): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  for (const jpeg of jpegs) {
    const image = await pdf.embedJpg(jpeg);
    const page = pdf.addPage([image.width, image.height]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: image.width,
      height: image.height,
    });
  }
  return Buffer.from(await pdf.save());
}

export async function countPdfPages(pdf: Buffer): Promise<number> {
  try {
    const doc = await PDFDocument.load(pdf, { updateMetadata: false });
    return doc.getPageCount();
  } catch {
    // Encrypted or damaged PDFs cannot be processed.
    throw new UploadRejectedError('unsupported_file');
  }
}

function sha256(...parts: Buffer[]): string {
  const hash = createHash('sha256');
  for (const part of parts) {
    hash.update(part);
  }
  return hash.digest('hex');
}

/** Display-only name: no path, no control characters, bounded length. */
export function cleanOriginalName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (cleaned || 'document').slice(0, 120);
}

/**
 * One PDF, or one to MAX_PHOTOS_PER_DOCUMENT photos (pages in order).
 * Returns the PDF to store; throws UploadRejectedError with a reason.
 */
export async function prepareUpload(
  files: IncomingFile[],
): Promise<PreparedUpload> {
  const first = files[0];
  if (!first) {
    throw new UploadRejectedError('empty_upload');
  }
  const kinds = await Promise.all(files.map((f) => detectKind(f.buffer)));
  if (kinds.some((k) => k === null)) {
    throw new UploadRejectedError('unsupported_file');
  }
  const originalName = cleanOriginalName(first.originalName);

  if (kinds.includes('pdf')) {
    if (files.length > 1) {
      throw new UploadRejectedError('mixed_upload');
    }
    const pageCount = await countPdfPages(first.buffer);
    if (pageCount > MAX_PAGES_PER_DOCUMENT) {
      throw new UploadRejectedError('too_many_pages');
    }
    return {
      pdf: first.buffer,
      pageCount,
      sha256: sha256(first.buffer),
      originalName,
    };
  }

  if (files.length > MAX_PHOTOS_PER_DOCUMENT) {
    throw new UploadRejectedError('too_many_photos');
  }
  const jpegs: Buffer[] = [];
  for (const [index, file] of files.entries()) {
    const kind = kinds[index] as Exclude<UploadKind, 'pdf'>;
    try {
      jpegs.push(await normalizeImage(file.buffer, kind));
    } catch {
      throw new UploadRejectedError('unsupported_file');
    }
  }
  return {
    pdf: await assemblePdf(jpegs),
    pageCount: jpegs.length,
    // The same photos in the same order are the same document.
    sha256: sha256(...files.map((f) => Buffer.from(sha256(f.buffer), 'hex'))),
    originalName,
  };
}
