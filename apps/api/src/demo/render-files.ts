import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { rgb } from '@cantoo/pdf-lib';
import sharp from 'sharp';
import { newPdf, wrap } from '../common/pdf/text';
import { DEMO_DOCUMENTS, type DemoDocument } from './documents';
import { PHOTO_SERIES } from './patient';
import { pageTexts } from './page-text';

const A4 = [595.28, 841.89] as const;
const MARGIN = 56;
const INK = rgb(0.12, 0.13, 0.15);
const GREY = rgb(0.42, 0.44, 0.47);
const LINE = rgb(0.78, 0.8, 0.82);

/** Lays the page texts out as a plain clinic print-out. */
async function renderPdf(document: DemoDocument): Promise<Uint8Array> {
  const { pdf, regular, bold } = await newPdf(document.title);
  const fixed = new Date(`${document.date}T12:00:00Z`);
  pdf.setCreationDate(fixed);
  pdf.setModificationDate(fixed);
  const width = A4[0] - 2 * MARGIN;
  const texts = pageTexts(document);
  for (const [index, text] of texts.entries()) {
    const page = pdf.addPage([...A4]);
    let y = A4[1] - MARGIN;
    const line = (value: string, x: number, size: number, heavy = false) =>
      page.drawText(value, {
        x,
        y,
        size,
        font: heavy ? bold : regular,
        color: INK,
      });
    line(document.institution, MARGIN, 11, true);
    y -= 15;
    page.drawText(document.doctor, {
      x: MARGIN,
      y,
      size: 9,
      font: regular,
      color: GREY,
    });
    y -= 12;
    const rule = (gap: number) => {
      page.drawLine({
        start: { x: MARGIN, y },
        end: { x: MARGIN + width, y },
        thickness: 0.6,
        color: LINE,
      });
      y -= gap;
    };
    rule(30);
    for (const block of text.split('\n\n')) {
      if (block.startsWith('|')) {
        const rows = block
          .split('\n')
          .filter((row) => !/^\|[\s|-]+\|$/.test(row))
          .map((row) =>
            row
              .slice(1, -1)
              .split('|')
              .map((cell) => cell.trim()),
          );
        const columns = rows[0]?.length ?? 1;
        const first = width * 0.44;
        const other = (width - first) / Math.max(1, columns - 1);
        rows.forEach((cells, row) => {
          cells.forEach((cell, i) =>
            line(
              cell,
              MARGIN + (i === 0 ? 0 : first + (i - 1) * other),
              9.5,
              row === 0,
            ),
          );
          y -= 6;
          rule(13);
        });
        y -= 6;
        continue;
      }
      const heading = /^(#+) (.*)$/.exec(block);
      const size = heading ? (heading[1] === '#' ? 15 : 11.5) : 10.5;
      const font = heading ? bold : regular;
      const plain = (heading?.[2] ?? block).replaceAll('**', '');
      for (const part of wrap(plain, width, (t) =>
        font.widthOfTextAtSize(t, size),
      )) {
        line(part, MARGIN, size, !!heading);
        y -= size * 1.5;
      }
      y -= heading ? 3 : 8;
    }
    page.drawText(
      document.language === 'hu'
        ? `Kitalált lelet a Consilium demójához · ${index + 1}/${texts.length}. oldal`
        : `Fictional document for the Consilium demo · page ${index + 1}/${texts.length}`,
      { x: MARGIN, y: 32, size: 8, font: regular, color: GREY },
    );
  }
  return pdf.save();
}

/** A drawing: no photo of a real person belongs in the demo. */
function drawing(kind: 'mole' | 'scar', index: number): string {
  const skin = `<radialGradient id="s" cx="${45 + index * 4}%" cy="40%" r="85%"><stop offset="0" stop-color="#eec3a4"/><stop offset="1" stop-color="#cf9676"/></radialGradient>
    <filter id="n"><feTurbulence baseFrequency="0.9" numOctaves="2" seed="${index + 3}"/><feColorMatrix values="0 0 0 0 .45 0 0 0 0 .25 0 0 0 0 .15 0 0 0 .22 0"/></filter>
    <filter id="b"><feGaussianBlur stdDeviation="5"/></filter>`;
  const x = 600 + index * 14;
  const mark =
    kind === 'mole'
      ? `<ellipse cx="${x}" cy="450" rx="74" ry="68" fill="#7a4a30" filter="url(#b)"/><ellipse cx="${x - 8}" cy="444" rx="46" ry="42" fill="#5f3722" filter="url(#b)" opacity=".7"/>
         <circle cx="260" cy="690" r="9" fill="#9c6546"/><circle cx="960" cy="230" r="7" fill="#9c6546"/>`
      : `<path d="M ${x - 20} 250 C ${x + 30} 380 ${x - 30} 520 ${x + 10} 650" fill="none" stroke="${['#b9504a', '#c87768', '#dba58e'][index] ?? '#dba58e'}" stroke-width="${[22, 16, 11][index] ?? 11}" stroke-linecap="round" filter="url(#b)"/>
         <path d="M 120 760 C 420 720 780 800 1100 745" fill="none" stroke="#b67c5d" stroke-width="7" opacity=".6" filter="url(#b)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><defs>${skin}</defs><rect width="1200" height="900" fill="url(#s)"/>${mark}<rect width="1200" height="900" filter="url(#n)"/></svg>`;
}

/** Writes the files that come with the app (pnpm demo:files). */
export async function renderFiles(folder: string): Promise<number> {
  await mkdir(folder, { recursive: true });
  let count = 0;
  for (const document of DEMO_DOCUMENTS) {
    await writeFile(
      join(folder, `${document.key}.pdf`),
      await renderPdf(document),
    );
    count++;
  }
  for (const { key, photos } of PHOTO_SERIES) {
    for (const index of photos.keys()) {
      await writeFile(
        join(folder, `${key}-${index + 1}.jpg`),
        await sharp(Buffer.from(drawing(key, index)))
          .jpeg({ quality: 82 })
          .toBuffer(),
      );
      count++;
    }
  }
  return count;
}
