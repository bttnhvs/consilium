import { fuse } from './fuse';

const c = (chunkId: string, documentId = `doc-${chunkId}`) => ({
  chunkId,
  documentId,
});

describe('fuse', () => {
  it('puts a passage found both ways above the top of either list', () => {
    const result = fuse([c('a'), c('both')], [c('b'), c('both')]);
    expect(result.map((r) => r.chunkId)).toEqual(['both', 'a', 'b']);
  });

  it('prefers the word match at equal rank', () => {
    expect(fuse([c('w')], [c('m')]).map((r) => r.matchedBy)).toEqual([
      'words',
      'meaning',
    ]);
  });

  it('returns each document once, with its best passage', () => {
    const result = fuse([c('p1', 'd'), c('p2', 'd')], [c('p2', 'd'), c('x')]);
    expect(result).toEqual([
      { documentId: 'd', chunkId: 'p2', matchedBy: 'words', moreMatches: 1 },
      {
        documentId: 'doc-x',
        chunkId: 'x',
        matchedBy: 'meaning',
        moreMatches: 0,
      },
    ]);
  });

  it('works with one list only', () => {
    expect(fuse([], [c('m')])[0]?.matchedBy).toBe('meaning');
    expect(fuse([], [])).toEqual([]);
  });
});
