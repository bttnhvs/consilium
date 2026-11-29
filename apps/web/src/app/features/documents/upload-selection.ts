import { MAX_PHOTOS_PER_DOCUMENT, MAX_UPLOAD_BYTES } from '@consilium/shared';

export type Selection =
  | { kind: 'pdf'; file: File }
  | { kind: 'photos'; files: File[] }
  | { kind: 'invalid'; messageKey: string; params?: Record<string, string> };

const IMAGE_EXTENSIONS = /\.(jpe?g|png|heic|heif)$/i;

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

/** Phones may leave HEIC without a MIME type; fall back to the extension. */
function isImage(file: File): boolean {
  return (
    ['image/jpeg', 'image/png', 'image/heic', 'image/heif'].includes(
      file.type,
    ) || IMAGE_EXTENSIONS.test(file.name)
  );
}

/**
 * Checks a selection before anything is uploaded, so the user gets an
 * answer at once. The server checks the bytes again; this is only for UX.
 */
export function classifySelection(files: File[]): Selection {
  if (files.length === 0) {
    return { kind: 'invalid', messageKey: 'documents.toast.unsupported' };
  }
  const tooLarge = files.find((f) => f.size > MAX_UPLOAD_BYTES);
  if (tooLarge) {
    return {
      kind: 'invalid',
      messageKey: 'documents.toast.tooLarge',
      params: { name: tooLarge.name },
    };
  }
  if (files.some((f) => !isPdf(f) && !isImage(f))) {
    return { kind: 'invalid', messageKey: 'documents.toast.unsupported' };
  }
  const pdfs = files.filter(isPdf);
  if (pdfs.length > 0) {
    const [pdf] = pdfs;
    return files.length === 1 && pdf
      ? { kind: 'pdf', file: pdf }
      : { kind: 'invalid', messageKey: 'documents.toast.mixed' };
  }
  if (files.length > MAX_PHOTOS_PER_DOCUMENT) {
    return { kind: 'invalid', messageKey: 'documents.toast.tooManyPhotos' };
  }
  return { kind: 'photos', files };
}

/** Moves one item, returning a new array. */
export function move<T>(items: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) {
    return [...items];
  }
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  if (item !== undefined) {
    copy.splice(to, 0, item);
  }
  return copy;
}
