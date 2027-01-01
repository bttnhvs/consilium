import type { PhotoDto } from '@consilium/shared';
import { comparedPair } from './compare';

const photo = (id: string): PhotoDto => ({
  id,
  takenOn: '2026-11-08',
  note: null,
  url: '',
  thumbUrl: '',
});

describe('comparedPair', () => {
  const photos = [photo('a'), photo('b'), photo('c')];

  it('starts with the first and the last', () => {
    const pair = comparedPair(photos, null, null);
    expect([pair?.left.id, pair?.right.id]).toEqual(['a', 'c']);
  });

  it('keeps what was picked, unless it was deleted', () => {
    const pair = comparedPair(photos, 'b', 'gone');
    expect([pair?.left.id, pair?.right.id]).toEqual(['b', 'c']);
  });

  it('needs two photos', () => {
    expect(comparedPair([photo('a')], null, null)).toBeNull();
  });
});
