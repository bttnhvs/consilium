import type { SnippetPart } from '@consilium/shared';
import { fold } from './query-words';

export const SNIPPET_LENGTH = 220;

/** Transcribed Markdown as plain reading text; table cells joined by "·". */
export function plainText(markdown: string): string {
  return markdown
    .split('\n')
    .filter((line) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(line))
    .map((line) =>
      line
        .replace(/^\s*(#{1,6}|[-*+]|>)\s+/, '')
        .replace(/\*\*|__|`/g, '')
        .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
        .replace(/\s*\|\s*/g, ' · ')
        // Empty cells at the end of a row.
        .replace(/(\s*·\s*)+$/, '')
        .trim(),
    )
    .filter((line) => line !== '')
    .join('\n')
    .replace(/[^\S\n]+/g, ' ');
}

interface Token {
  text: string;
  match: boolean;
}

function tokenize(text: string, prefixes: string[]): Token[] {
  // Keep hyphens inside words, so "D-vitamin" is one word.
  return (
    text.match(/[\p{L}\p{N}]+(?:[-.][\p{L}\p{N}]+)*|[^\p{L}\p{N}]+/gu) ?? []
  ).map((token) => {
    const folded = fold(token);
    const parts = [folded, ...folded.split('-')];
    return {
      text: token,
      match: prefixes.some((p) => parts.some((part) => part.startsWith(p))),
    };
  });
}

/**
 * The part of a passage worth showing: starts a little before the first
 * matching word, on a line start if one is near. Returned as pieces, not
 * HTML, so document text can never become markup in the browser.
 */
export function snippet(markdown: string, prefixes: string[]): SnippetPart[] {
  const tokens = tokenize(plainText(markdown), prefixes);
  const firstMatch = tokens.findIndex((token) => token.match);

  let start = Math.max(firstMatch, 0);
  let before = 0;
  while (start > 0 && before < 60) {
    const previous = tokens[start - 1]?.text ?? '';
    if (previous.includes('\n')) {
      break;
    }
    before += previous.length;
    start -= 1;
  }

  const parts: SnippetPart[] = start > 0 ? [{ text: '… ', match: false }] : [];
  let length = 0;
  let index = start;
  for (; index < tokens.length && length < SNIPPET_LENGTH; index++) {
    const token = tokens[index] as Token;
    // A long unbroken token must not blow up the row.
    const text = token.text
      .replace(/\s*\n\s*/g, ' – ')
      .slice(0, SNIPPET_LENGTH);
    length += text.length;
    const last = parts.at(-1);
    if (last && last.match === token.match) {
      last.text += text;
    } else {
      parts.push({ text, match: token.match });
    }
  }
  if (index < tokens.length) {
    parts.push({ text: ' …', match: false });
  }
  return parts;
}
