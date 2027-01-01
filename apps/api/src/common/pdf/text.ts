import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import fontkit from '@cantoo/fontkit';
import { PDFDocument } from '@cantoo/pdf-lib';

// An open font with every Hungarian letter and the signs of lab units.
const resolve = createRequire(__filename).resolve;
const font = (name: string) =>
  readFile(resolve(`dejavu-fonts-ttf/ttf/${name}.ttf`));

/**
 * Breaks a text into lines that fit; a word longer than a line is cut. Each
 * word is measured once, so long texts stay cheap.
 */
export function wrap(
  text: string,
  width: number,
  measure: (text: string) => number,
): string[] {
  const space = measure(' ');
  const lines: string[] = [];
  let line = '';
  let used = 0;
  const add = (part: string, size: number, gap: number) => {
    if (line && used + gap + size > width) {
      lines.push(line);
      line = '';
      used = 0;
    }
    used += (line ? gap : 0) + size;
    line += (line && gap ? ' ' : '') + part;
  };
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const size = measure(word);
    if (size <= width) {
      add(word, size, space);
      continue;
    }
    if (line) lines.push(line);
    line = '';
    used = 0;
    for (const char of word) add(char, measure(char), 0);
  }
  if (line) lines.push(line);
  return lines;
}

/** An empty document with both weights of the font. */
export async function newPdf(title: string) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(title);
  const regular = await pdf.embedFont(await font('DejaVuSansCondensed'), {
    subset: true,
  });
  const bold = await pdf.embedFont(await font('DejaVuSansCondensed-Bold'), {
    subset: true,
  });
  return { pdf, regular, bold };
}
