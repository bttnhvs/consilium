import { expect, test } from '@playwright/test';
import { register, uniqueEmail } from './support';

/**
 * A two-page PDF built in memory: fictional text only, valid xref offsets,
 * so both the API's checks and PDF.js accept it.
 */
function fictionalPdf(): Buffer {
  const pageObject = (contentId: number) =>
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ` +
    `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
  const stream = (text: string) => {
    const body = `BT /F1 18 Tf 72 760 Td (${text}) Tj ET`;
    return `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;
  };
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [4 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    pageObject(6),
    pageObject(7),
    stream('Kitalalt Labor Kft. - E2E teszt lelet, 1. oldal'),
    stream('Kitalalt Labor Kft. - E2E teszt lelet, 2. oldal'),
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

test('upload a PDF, open it in the viewer, then delete it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await register(page, uniqueEmail());
  await page.goto('/documents');
  await expect(
    page.getByRole('heading', { name: 'Még nincs feltöltött dokumentumod' }),
  ).toBeVisible();

  // The picker input is hidden behind the "Fájl kiválasztása" button.
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Fájl kiválasztása' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'e2e-kitalalt-lelet.pdf',
    mimeType: 'application/pdf',
    buffer: fictionalPdf(),
  });

  // First upload asks for consent to send content to the AI provider.
  const consent = page.getByRole('dialog', {
    name: 'Mielőtt feltöltöd az első leletet',
  });
  await expect(consent.getByText('Fejlesztői mód')).toBeVisible();
  await consent.getByRole('button', { name: 'Elfogadom' }).click();
  await expect(consent).toBeHidden();
  await expect(
    page.getByText('Feltöltve. A feldolgozás elindult.'),
  ).toBeVisible();

  // The server must run with LLM_PROVIDER=fake: canned data, no outside call.
  const row = page.getByRole('link', { name: /MINTAADAT – laborlelet/ });
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);

  const viewer = page.getByRole('region', { name: 'Eredeti dokumentum' });
  await expect(viewer.getByText('Eredeti, 2 oldal')).toBeVisible();
  await expect(viewer.getByText('1 / 2')).toBeVisible();
  await viewer.getByRole('button', { name: 'Következő oldal' }).click();
  await expect(viewer.getByText('2 / 2')).toBeVisible();
  await expect(
    viewer.getByRole('img', { name: 'Az eredeti dokumentum 2. oldala' }),
  ).toBeVisible();

  // Extracted data reaches the page (status "ready").
  await expect(page.getByRole('row', { name: /Ferritin/ })).toBeVisible();

  await page.getByRole('button', { name: 'Törlés' }).click();
  const confirm = page.getByRole('dialog', {
    name: 'Törlöd a dokumentumot?',
  });
  await confirm.getByRole('button', { name: 'Végleges törlés' }).click();
  await expect(page).toHaveURL('/documents');
  await expect(page.getByText('Dokumentum törölve.')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Még nincs feltöltött dokumentumod' }),
  ).toBeVisible();
});
