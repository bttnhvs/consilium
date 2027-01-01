import { expect, type Locator, type Page } from '@playwright/test';

export const PASSWORD = 'correct horse battery';

/** A fresh, obviously fictional account per test. */
export function uniqueEmail(): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `e2e-${id}@example.com`;
}

export async function createAccount(page: Page, email: string): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('E-mail-cím').fill(email);
  await page.getByLabel('Jelszó', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Fiók létrehozása' }).click();
  await expect(page).toHaveURL('/welcome');
}

/** A new account on the overview, with the first steps skipped. */
export async function register(page: Page, email: string): Promise<void> {
  await createAccount(page, email);
  await page.getByRole('button', { name: 'Kihagyom' }).click();
  await page.getByRole('link', { name: 'Előbb körülnézek' }).click();
  await expect(page).toHaveURL('/');
}

export async function login(page: Page, email: string): Promise<void> {
  await page.getByLabel('E-mail-cím').fill(email);
  await page.getByLabel('Jelszó', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Belépés' }).click();
}

/**
 * A two-page PDF built in memory: fictional text only, valid xref offsets,
 * so both the API's checks and PDF.js accept it.
 */
function fictionalPdf(label = 'E2E teszt lelet'): Buffer {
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
    stream(`Kitalalt Labor Kft. - ${label}, 1. oldal`),
    stream(`Kitalalt Labor Kft. - ${label}, 2. oldal`),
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

/** Picks a fictional PDF on /documents; another label is another document. */
export async function pickPdf(page: Page, label?: string): Promise<void> {
  // The picker input is hidden behind the "Fájl kiválasztása" button.
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Fájl kiválasztása' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'e2e-kitalalt-lelet.pdf',
    mimeType: 'application/pdf',
    buffer: fictionalPdf(label),
  });
}

/** Uploads the first document and accepts the first-use consent. */
export async function uploadFirstDocument(
  page: Page,
  label?: string,
): Promise<void> {
  await pickPdf(page, label);

  // First upload asks for consent to send content to the AI provider.
  const consent = page.getByRole('dialog', {
    name: 'Mielőtt az AI az adataiddal dolgozik',
  });
  await expect(consent.getByText('Fejlesztői mód')).toBeVisible();
  await consent.getByRole('button', { name: 'Elfogadom' }).click();
  await expect(consent).toBeHidden();
  await expect(
    page.getByText('Feltöltve. A feldolgozás elindult.'),
  ).toBeVisible();
}

/** The list of conversations: a side panel, or a sheet on narrow screens. */
export async function openConversations(page: Page): Promise<Locator> {
  const open = page.getByRole('button', { name: 'Korábbiak' });
  if (await open.isVisible()) {
    await open.click();
    return page.getByRole('dialog', { name: 'Korábbi beszélgetések' });
  }
  return page.getByRole('region', { name: 'Korábbi beszélgetések' });
}

/** Stores a blood pressure reading of the signed-in user, as if typed in. */
export async function addPressure(
  page: Page,
  systolic: number,
  diastolic: number,
  daysAgo = 0,
): Promise<void> {
  const status = await page.evaluate(
    async (values) => {
      const { ago, ...pressure } = values;
      const response = await fetch('/api/v1/measurements', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          measuredAt: new Date(Date.now() - ago - 60_000).toISOString(),
          values: pressure,
        }),
      });
      return response.status;
    },
    {
      bp_systolic: systolic,
      bp_diastolic: diastolic,
      ago: daysAgo * 86_400_000,
    },
  );
  expect(status).toBe(204);
}
