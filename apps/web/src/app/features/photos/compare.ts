import type { PhotoDto } from '@consilium/shared';

/**
 * The two photos next to each other: the picked ones, or the first and the
 * last. A picked photo that was deleted falls back to these too.
 */
export function comparedPair(
  photos: PhotoDto[],
  left: string | null,
  right: string | null,
): { left: PhotoDto; right: PhotoDto } | null {
  const first = photos[0];
  const last = photos.at(-1);
  if (!first || !last || photos.length < 2) return null;
  return {
    left: photos.find(({ id }) => id === left) ?? first,
    right: photos.find(({ id }) => id === right) ?? last,
  };
}
