import { EMBEDDING_DIMENSIONS } from '../../db/schema';
import {
  EmbeddingProvider,
  type EmbeddingResult,
  type PassageInput,
} from './embedding.types';

/**
 * Stand-in for "meaning" in development and tests: groups of related words
 * share a dimension, so a described symptom finds the matching passage.
 */
const TOPICS: string[][] = [
  ['ferritin', 'vas', 'vashiany', 'faradt', 'verszeg', 'iron', 'anaemi'],
  ['tsh', 'pajzsmirigy', 'thyroid'],
  ['koleszterin', 'ldl', 'verzsir', 'cholesterol'],
  ['zsibbad', 'csuklo', 'keztoalagut', 'wrist', 'numb'],
];

function fold(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function fakeVector(text: string): number[] {
  const words = fold(text).split(/[^\p{L}\p{N}]+/u);
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  TOPICS.forEach((topic, i) => {
    if (words.some((word) => topic.some((stem) => word.startsWith(stem)))) {
      vector[i] = 1;
    }
  });
  // The rest keeps texts without a topic apart from every topic, and the
  // vector non-zero (cosine distance is undefined for zero vectors).
  if (!vector.some((v) => v > 0)) {
    vector[TOPICS.length] = 1;
  }
  const norm = Math.hypot(...vector);
  return vector.map((v) => v / norm);
}

/** Offline and deterministic (EMBEDDING_PROVIDER=fake); not in production. */
export class FakeEmbeddingProvider extends EmbeddingProvider {
  readonly minSimilarity = 0.5;

  async embedPassages(
    _model: string,
    passages: PassageInput[],
  ): Promise<EmbeddingResult> {
    return { vectors: passages.map((p) => fakeVector(p.text)), inputTokens: 0 };
  }

  async embedQuery(_model: string, query: string): Promise<EmbeddingResult> {
    const vector = fakeVector(query);
    // A query without a known topic should match nothing by meaning.
    if (vector[TOPICS.length] === 1) {
      vector[TOPICS.length] = 0;
      vector[TOPICS.length + 1] = 1;
    }
    return { vectors: [vector], inputTokens: 0 };
  }
}
