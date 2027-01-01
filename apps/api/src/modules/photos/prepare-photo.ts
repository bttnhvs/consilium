import sharp from 'sharp';
import {
  detectKind,
  normalizeImage,
} from '../../ingestion/prepare/prepare-upload';

const THUMB_SIDE = 480;

/**
 * Phone photo to an upright JPEG and a small square one. Writing it anew
 * leaves out everything the phone stored with it, the place above all.
 * Null when the file is not a photo we can read.
 */
export async function preparePhoto(
  buffer: Buffer,
): Promise<{ full: Buffer; thumb: Buffer } | null> {
  const kind = await detectKind(buffer);
  if (kind === null || kind === 'pdf') return null;
  try {
    const full = await normalizeImage(buffer, kind);
    const thumb = await sharp(full)
      .resize(THUMB_SIDE, THUMB_SIDE, { fit: 'cover' })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer();
    return { full, thumb };
  } catch {
    return null;
  }
}
