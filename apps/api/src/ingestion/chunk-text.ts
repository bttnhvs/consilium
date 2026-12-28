import type { TranscribedPage } from './steps';

export const CHUNK_SIZE = 800;
export const CHUNK_OVERLAP = 100;

export interface TextChunk {
  pageNo: number;
  chunkNo: number;
  content: string;
}

/** Splits a piece that is too long on its own, at a space where possible. */
function splitLong(piece: string): string[] {
  const parts: string[] = [];
  let rest = piece;
  while (rest.length > CHUNK_SIZE) {
    const space = rest.lastIndexOf(' ', CHUNK_SIZE);
    const at = space > CHUNK_SIZE / 2 ? space : CHUNK_SIZE;
    parts.push(rest.slice(0, at).trimEnd());
    rest = rest.slice(at).trimStart();
  }
  parts.push(rest);
  return parts;
}

/** Paragraphs that fit stay whole; longer ones fall apart into lines. */
function pieces(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .flatMap((paragraph) =>
      paragraph.length <= CHUNK_SIZE ? [paragraph] : paragraph.split('\n'),
    )
    .map((piece) => piece.trim())
    .filter((piece) => piece !== '')
    .flatMap(splitLong);
}

/** The end of the previous chunk, cut at a line or word start. */
function overlapOf(chunk: string): string {
  if (chunk.length <= CHUNK_OVERLAP) {
    return '';
  }
  const tail = chunk.slice(-CHUNK_OVERLAP);
  const line = tail.indexOf('\n');
  const start = line >= 0 ? line : tail.indexOf(' ');
  return start >= 0 ? tail.slice(start).trim() : '';
}

function chunkPage(text: string): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const piece of pieces(text)) {
    if (current && current.length + piece.length + 1 > CHUNK_SIZE) {
      chunks.push(current);
      const overlap = overlapOf(current);
      current =
        overlap && overlap.length + piece.length + 1 <= CHUNK_SIZE
          ? `${overlap}\n${piece}`
          : piece;
    } else {
      current = current ? `${current}\n${piece}` : piece;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
}

/**
 * Passages for search: about 800 characters, never across pages (a hit must
 * open one page), cut at paragraphs or table rows, with a short overlap so a
 * sentence at a boundary is found in one piece.
 */
export function chunkPages(pages: TranscribedPage[]): TextChunk[] {
  return pages
    .flatMap((page) =>
      chunkPage(page.text).map((content) => ({ pageNo: page.pageNo, content })),
    )
    .map((chunk, chunkNo) => ({ ...chunk, chunkNo }));
}
