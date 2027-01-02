import {
  applyEdit,
  cornerAt,
  drawing,
  type Matrix,
  moveCorner,
  turnRight,
  UNCHANGED,
} from './page-edit';

const crop = { left: 10, top: 20, right: 30, bottom: 40 };
const photo = { width: 400, height: 300 };

/** Where a point of the photo lands on the canvas. */
function place([a, b, c, d, e, f]: Matrix, x: number, y: number): number[] {
  // `+ 0` because -0 is not 0 for toEqual.
  return [a * x + c * y + e, b * x + d * y + f].map((n) => Math.round(n) + 0);
}

describe('turnRight', () => {
  it('takes the kept part along, and four turns change nothing', () => {
    const once = turnRight({ turns: 0, crop });
    expect(once).toEqual({
      turns: 1,
      crop: { left: 40, top: 10, right: 20, bottom: 30 },
    });
    expect(turnRight(turnRight(turnRight(once)))).toEqual({ turns: 0, crop });
  });
});

describe('moveCorner', () => {
  it('moves the two sides of a corner', () => {
    const moved = moveCorner(crop, 'rb', 95, 90);
    expect(moved).toEqual({ left: 10, top: 20, right: 5, bottom: 10 });
    expect(cornerAt(moved, 'rb')).toEqual({ x: 95, y: 90 });
  });

  it('stays in the picture and never closes the frame', () => {
    expect(moveCorner(crop, 'lt', -50, 200)).toEqual({
      ...crop,
      left: 0,
      top: 40,
    });
  });
});

describe('drawing', () => {
  it.each([
    // turns, size, where the top left and the bottom right of the photo go
    [0, [400, 300], [0, 0], [400, 300]],
    [1, [300, 400], [300, 0], [0, 400]],
    [2, [400, 300], [400, 300], [0, 0]],
    [3, [300, 400], [0, 400], [300, 0]],
  ])('%i quarter turns', (turns, size, topLeft, bottomRight) => {
    const result = drawing(photo, { ...UNCHANGED, turns });
    expect([result.width, result.height]).toEqual(size);
    expect(place(result.matrix, 0, 0)).toEqual(topLeft);
    expect(place(result.matrix, 400, 300)).toEqual(bottomRight);
  });

  it('keeps the same part of the photo after a turn', () => {
    const straight = drawing(photo, { turns: 0, crop });
    expect([straight.width, straight.height]).toEqual([240, 120]);
    expect(place(straight.matrix, 40, 60)).toEqual([0, 0]);

    const turned = drawing(photo, turnRight({ turns: 0, crop }));
    expect([turned.width, turned.height]).toEqual([120, 240]);
    // The top left of the kept part is now at its top right.
    expect(place(turned.matrix, 40, 60)).toEqual([120, 0]);
  });

  it('makes a huge photo smaller', () => {
    const result = drawing({ width: 8000, height: 6000 }, UNCHANGED);
    expect([result.width, result.height]).toEqual([3000, 2250]);
    expect(place(result.matrix, 8000, 6000)).toEqual([3000, 2250]);
  });
});

describe('applyEdit', () => {
  it('leaves an unchanged photo as it was taken', async () => {
    const original = new File([], 'a.heic');
    expect(await applyEdit(original, UNCHANGED)).toBe(original);
  });
});
