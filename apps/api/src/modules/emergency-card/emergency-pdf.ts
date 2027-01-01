import { type PDFPage, rgb } from '@cantoo/pdf-lib';
import type { EmergencyCardDto, EmergencyExport } from '@consilium/shared';
import { newPdf, wrap } from '../../common/pdf/text';

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 50;
const LABEL_WIDTH = 120;
const TEXT_X = MARGIN + LABEL_WIDTH;
const TEXT_WIDTH = A4.width - MARGIN - TEXT_X;
const BOTTOM = 60;
const SIZE = 11;
const LINE = 16;
const INK = rgb(0.1, 0.1, 0.1);
const QUIET = rgb(0.35, 0.35, 0.35);
const RULE = rgb(0.8, 0.8, 0.8);

/** Kept in memory only, like what was typed in for it. */
export async function emergencyPdf(
  card: EmergencyCardDto,
  own: EmergencyExport,
): Promise<Uint8Array> {
  const { pdf, regular, bold } = await newPdf(
    `${card.title.hu} / ${card.title.en}`,
  );
  let page: PDFPage = pdf.addPage([A4.width, A4.height]);
  let y = A4.height - MARGIN;
  const nextPage = () => {
    page = pdf.addPage([A4.width, A4.height]);
    y = A4.height - MARGIN;
  };

  y -= 18;
  page.drawText(card.title.hu, { x: MARGIN, y, size: 18, font: bold });
  y -= LINE;
  page.drawText(card.title.en, {
    x: MARGIN,
    y,
    size: SIZE,
    font: regular,
    color: QUIET,
  });
  y -= 14;

  const row = (label: { hu: string; en: string }, lines: string[]) => {
    const text = lines.flatMap((line) =>
      wrap(line, TEXT_WIDTH, (part) => regular.widthOfTextAtSize(part, SIZE)),
    );
    if (y - 2 * LINE - 12 < BOTTOM) nextPage();
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: A4.width - MARGIN, y },
      thickness: 0.5,
      color: RULE,
    });
    y -= 4;
    const top = y;
    page.drawText(label.hu, {
      x: MARGIN,
      y: top - LINE,
      size: SIZE,
      font: bold,
      color: INK,
    });
    page.drawText(label.en, {
      x: MARGIN,
      y: top - LINE - 12,
      size: 9,
      font: regular,
      color: QUIET,
    });
    const first = page;
    for (const line of text) {
      if (y - LINE < BOTTOM) nextPage();
      y -= LINE;
      page.drawText(line, {
        x: TEXT_X,
        y,
        size: SIZE,
        font: regular,
        color: INK,
      });
    }
    if (text.length === 0) {
      // Room to write by hand.
      y -= LINE + 6;
      page.drawLine({
        start: { x: TEXT_X, y },
        end: { x: A4.width - MARGIN, y },
        thickness: 0.7,
        color: QUIET,
        dashArray: [1, 3],
      });
    }
    // The label takes two lines even next to one line of text.
    if (page === first) y = Math.min(y, top - LINE - 12);
    y -= 8;
  };

  row(card.name, own.name ? [own.name] : []);
  for (const { label, lines } of card.rows) row(label, lines);
  const contact = [own.contactName, own.contactPhone].filter(Boolean);
  row(card.contact, contact.length ? [contact.join(', ')] : []);

  if (y - 40 < BOTTOM) nextPage();
  y -= 20;
  const small = { x: MARGIN, size: 9, font: regular, color: QUIET };
  page.drawText(`${card.date}. ${card.footer.hu}`, { ...small, y });
  page.drawText(card.footer.en, { ...small, y: y - 12 });
  return pdf.save();
}
