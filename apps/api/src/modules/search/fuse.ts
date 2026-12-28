/** Reciprocal Rank Fusion constant from the original paper; damps rank 1. */
export const RRF_K = 60;

export interface RankedChunk {
  chunkId: string;
  documentId: string;
}

export interface FusedDocument {
  documentId: string;
  /** Best passage of the document. */
  chunkId: string;
  matchedBy: 'words' | 'meaning';
  moreMatches: number;
}

/**
 * Merges the word and the meaning result lists by rank, not by score: the
 * two scores have different scales and cannot be added. A passage high on
 * both lists wins. Then one entry per document, led by its best passage.
 */
export function fuse(
  byWords: RankedChunk[],
  byMeaning: RankedChunk[],
): FusedDocument[] {
  const chunks = new Map<string, RankedChunk & { score: number }>();
  for (const list of [byWords, byMeaning]) {
    list.forEach((chunk, index) => {
      const entry = chunks.get(chunk.chunkId) ?? { ...chunk, score: 0 };
      entry.score += 1 / (RRF_K + index + 1);
      chunks.set(chunk.chunkId, entry);
    });
  }
  const wordHits = new Set(byWords.map((c) => c.chunkId));
  const documents = new Map<string, FusedDocument>();
  // Array.sort is stable: at equal scores a word match stays first.
  for (const c of [...chunks.values()].sort((a, b) => b.score - a.score)) {
    const seen = documents.get(c.documentId);
    if (seen) {
      seen.moreMatches += 1;
    } else {
      documents.set(c.documentId, {
        documentId: c.documentId,
        chunkId: c.chunkId,
        matchedBy: wordHits.has(c.chunkId) ? 'words' : 'meaning',
        moreMatches: 0,
      });
    }
  }
  return [...documents.values()];
}
