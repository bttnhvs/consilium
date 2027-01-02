/** What is cut off at each side, in percent of the turned picture. */
export interface Crop {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Corner = 'lt' | 'rt' | 'lb' | 'rb';

export interface PageEdit {
  /** Quarter turns to the right, 0 to 3. */
  turns: number;
  crop: Crop;
}

/** A photo waiting for the upload: as taken, what was asked, and the result. */
export interface StagedPage {
  id: number;
  original: File;
  edit: PageEdit;
  /** What is shown and uploaded; the original when nothing was changed. */
  file: File;
}

/** As the canvas takes it: a, b, c, d, e, f. */
export type Matrix = [number, number, number, number, number, number];

export interface Size {
  width: number;
  height: number;
}

const WHOLE: Crop = { left: 0, top: 0, right: 0, bottom: 0 };
export const UNCHANGED: PageEdit = { turns: 0, crop: WHOLE };

/** So much always stays, or the corners would meet. */
const MIN_KEPT = 20;
/** The server keeps 2000 px; more would only make the upload slower. */
const MAX_SIDE = 3000;

export function isCropped({ left, top, right, bottom }: Crop): boolean {
  return left + top + right + bottom > 0;
}

/** A quarter turn to the right; the kept part turns along. */
export function turnRight({ turns, crop }: PageEdit): PageEdit {
  return {
    turns: (turns + 1) % 4,
    crop: {
      left: crop.bottom,
      top: crop.left,
      right: crop.top,
      bottom: crop.right,
    },
  };
}

/** Where a corner is, in percent from the top left of the picture. */
export function cornerAt(crop: Crop, corner: Corner): { x: number; y: number } {
  return {
    x: corner[0] === 'l' ? crop.left : 100 - crop.right,
    y: corner[1] === 't' ? crop.top : 100 - crop.bottom,
  };
}

export function moveCorner(
  crop: Crop,
  corner: Corner,
  x: number,
  y: number,
): Crop {
  const cut = (value: number, opposite: number) =>
    Math.min(Math.max(value, 0), 100 - MIN_KEPT - opposite);
  return {
    ...crop,
    ...(corner[0] === 'l'
      ? { left: cut(x, crop.right) }
      : { right: cut(100 - x, crop.left) }),
    ...(corner[1] === 't'
      ? { top: cut(y, crop.bottom) }
      : { bottom: cut(100 - y, crop.top) }),
  };
}

export function turnedSize({ width, height }: Size, turns: number): Size {
  return turns % 2 === 0 ? { width, height } : { width: height, height: width };
}

/** The size of the result, and the canvas matrix that draws it. */
export function drawing(
  size: Size,
  { turns, crop }: PageEdit,
): Size & { matrix: Matrix } {
  const turned = turnedSize(size, turns);
  const x = (crop.left / 100) * turned.width;
  const y = (crop.top / 100) * turned.height;
  const width = turned.width * (1 - (crop.left + crop.right) / 100);
  const height = turned.height * (1 - (crop.top + crop.bottom) / 100);
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const [cos, sin] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ][turns] as [number, number];
  // Turning is around the top left, which moves the picture out of view.
  const shiftX = (turns === 1 || turns === 2 ? turned.width : 0) - x;
  const shiftY = (turns === 2 || turns === 3 ? turned.height : 0) - y;
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
    matrix: [
      cos * scale,
      sin * scale,
      -sin * scale,
      cos * scale,
      shiftX * scale,
      shiftY * scale,
    ],
  };
}

/**
 * Makes the picture that is uploaded. Drawing it anew also drops the place
 * and the device from the photo. Throws when the browser cannot read it.
 */
export async function applyEdit(original: File, edit: PageEdit): Promise<File> {
  if (edit.turns === 0 && !isCropped(edit.crop)) return original;
  const url = URL.createObjectURL(original);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { width, height, matrix } = drawing(
      { width: image.naturalWidth, height: image.naturalHeight },
      edit,
    );
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    // A see-through PNG would turn black in a JPEG.
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
    context.setTransform(...matrix);
    context.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92),
    );
    if (!blob) throw new Error('no picture');
    const name = `${original.name.replace(/\.\w+$/, '')}.jpg`;
    return new File([blob], name, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}
