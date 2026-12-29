import { expect, test } from '@playwright/test';
import {
  openConversations,
  register,
  uniqueEmail,
  uploadFirstDocument,
} from './support';

test('ask, open the source, delete the document and the conversation', async ({
  page,
}) => {
  await register(page, uniqueEmail());
  await page.goto('/documents');
  await uploadFirstDocument(page);
  const title = 'MINTAADAT – laborlelet';
  await expect(page.getByText(title)).toBeVisible({ timeout: 20_000 });

  await page.goto('/consult');
  await expect(page.getByText('Ez nem orvosi tanács.')).toBeVisible();
  const field = page.getByLabel('Kérdés a háziorvosnak');
  await field.fill('Szorít a mellkasom. Milyen a ferritinem?');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('hívd a 112-t');

  const answer = page.getByRole('region', { name: 'Válasz', exact: true });
  await expect(answer).toContainText('ferritin 11 µg/l');
  await expect(answer).toContainText('Általános ismeret');
  await expect(page.getByText('ellenőrzött forrás')).toBeVisible();

  await expect(page).toHaveURL(/c=/);
  const conversation = page.url();

  // The source panel shows the quote and the page itself.
  await answer.getByRole('button', { name: /^Forrás: MINTAADAT/ }).click();
  const panel = page.getByRole('dialog', { name: title });
  await expect(panel.getByRole('blockquote')).toHaveText(
    'Ferritin · 11 L · µg/l · 15–150',
  );
  await expect(
    panel.getByRole('img', { name: 'Az eredeti dokumentum 1. oldala' }),
  ).toBeVisible();
  await panel.getByRole('link', { name: 'Teljes dokumentum' }).click();
  await expect(page).toHaveURL(/\/documents\/.+page=1/);

  // Deleting the document takes the quote out of the saved answer.
  await page.getByRole('button', { name: 'Törlés' }).click();
  const confirm = page.getByRole('dialog');
  await expect(confirm).toContainText('idézetek is eltűnnek');
  await confirm.getByRole('button', { name: 'Végleges törlés' }).click();
  await expect(page).toHaveURL('/documents');
  await page.goto(conversation);
  await expect(answer).toContainText('A forrást törölted');
  await expect(answer.getByRole('button', { name: /^Forrás/ })).toHaveCount(0);
});

test('a failed question can be tried again', async ({ page }) => {
  await register(page, uniqueEmail());
  await page.goto('/consult');
  const field = page.getByLabel('Kérdés a háziorvosnak');
  await field.fill('szimulált hiba');
  await page.getByRole('button', { name: 'Küldés' }).click();

  // The first question asks for the consent that covers questions too.
  const consent = page.getByRole('dialog', {
    name: 'Mielőtt az AI a leleteiddel dolgozik',
  });
  await consent.getByRole('button', { name: 'Elfogadom' }).click();

  await expect(page.getByText('nem számít bele a napi keretbe')).toBeVisible();
  await page.getByRole('button', { name: 'Újrapróbálás' }).click();
  const answer = page.getByRole('region', { name: 'Válasz', exact: true });
  await expect(answer).toContainText('nem találtam ehhez leletet');

  // Still there after a reload.
  await page.reload();
  await expect(answer).toContainText('nem találtam ehhez leletet');

  const history = await openConversations(page);
  await history.getByRole('button', { name: 'Törlés: szimulált hiba' }).click();
  await page
    .getByRole('dialog', { name: 'Törlöd a beszélgetést?' })
    .getByRole('button', { name: 'Törlés' })
    .click();
  await expect(page.getByText('Kérdezz a leleteidről')).toBeVisible();
  await expect(page).toHaveURL('/consult');
});
