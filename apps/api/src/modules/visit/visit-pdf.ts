import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import fontkit from '@cantoo/fontkit';
import { PDFDocument, type PDFFont, type PDFPage, rgb } from '@cantoo/pdf-lib';
import type { VisitSummaryDto } from '@consilium/shared';

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 50;
const WIDTH = A4.width - 2 * MARGIN;
const LINE = 1.4;
/** Room at the bottom for the note and the page number. */
const FOOT = 84;
const INK = rgb(0.1, 0.1, 0.1);
const QUIET = rgb(0.35, 0.35, 0.35);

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

/** Sets the page. Kept in memory only; the PDF is never stored. */
export async function visitPdf(
  summary: VisitSummaryDto,
  pageLabel: (n: number, of: number) => string,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(summary.title);
  const regular = await pdf.embedFont(await font('DejaVuSansCondensed'), {
    subset: true,
  });
  const bold = await pdf.embedFont(await font('DejaVuSansCondensed-Bold'), {
    subset: true,
  });

  let page: PDFPage = pdf.addPage([A4.width, A4.height]);
  let y = A4.height - MARGIN;
  const write = (
    text: string,
    options: { font?: PDFFont; size?: number; indent?: number; mark?: string },
  ) => {
    const { font: face = regular, size = 10, indent = 0, mark } = options;
    const lines = wrap(text, WIDTH - indent, (part) =>
      face.widthOfTextAtSize(part, size),
    );
    lines.forEach((line, index) => {
      if (y - size * LINE < FOOT) {
        page = pdf.addPage([A4.width, A4.height]);
        y = A4.height - MARGIN;
      }
      y -= size * LINE;
      const style = { y, size, font: face, color: INK };
      if (index === 0 && mark) page.drawText(mark, { ...style, x: MARGIN });
      page.drawText(line, { ...style, x: MARGIN + indent });
    });
  };

  write(summary.title, { font: bold, size: 17 });
  write(summary.date, { size: 10 });
  for (const { part, title, lines } of summary.sections) {
    if (lines.length === 0) continue;
    // A heading does not stay alone at the bottom of a page.
    if (y < FOOT + 46) y = 0;
    y -= 12;
    write(title, { font: bold, size: 11.5 });
    y -= 2;
    lines.forEach((line, index) =>
      write(line, {
        indent: 16,
        mark: part === 'questions' ? `${index + 1}.` : '•',
      }),
    );
  }

  const pages = pdf.getPages();
  pages.forEach((sheet, index) => {
    const style = { x: MARGIN, size: 8, font: regular, color: QUIET };
    const note = wrap(summary.footer, WIDTH, (part) =>
      regular.widthOfTextAtSize(part, 8),
    );
    note.forEach((line, row) =>
      sheet.drawText(line, { ...style, y: 56 - row * 11 }),
    );
    if (pages.length > 1) {
      sheet.drawText(pageLabel(index + 1, pages.length), { ...style, y: 30 });
    }
  });
  return pdf.save();
}
