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
  // One specialist instead of the team.
  await page.getByRole('button', { name: 'Egy szakértő' }).click();
  await page.getByRole('button', { name: 'Radiológus' }).click();
  await expect(page.getByText('A felvételt nem látja')).toBeVisible();
  await page.getByRole('button', { name: 'Laborértelmező' }).click();
  const field = page.getByLabel('Kérdés, a válaszadó: laborértelmező');
  await field.fill('Szorít a mellkasom. Milyen a ferritinem?');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('hívd a 112-t');

  const answer = page.getByRole('region', { name: 'Válasz', exact: true });
  await expect(answer).toContainText('ferritin 11 µg/l');
  await expect(answer).toContainText('Általános ismeret');
  await expect(page.getByText('ellenőrzött forrás')).toBeVisible();

  // A question for the doctor goes on the visit list with one tap.
  await answer.getByRole('button', { name: /^Felveszem a vizitre/ }).click();
  await expect(answer.getByText('Felvéve', { exact: true })).toBeVisible();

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

test('two specialists answer, and the safety check takes out advice', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await register(page, uniqueEmail());
  await page.goto('/documents');
  await uploadFirstDocument(page);
  await expect(page.getByText('MINTAADAT – laborlelet')).toBeVisible({
    timeout: 20_000,
  });

  await page.goto('/consult');
  const field = page.getByLabel('Kérdés a konzíliumnak');
  const answer = page.getByRole('region', { name: 'Válasz', exact: true });
  await field.fill('Miért vagyok fáradt? tiltott tanács');
  await field.press('Enter');
  await expect(answer).toContainText(
    'Laborértelmező és dietetikus válasza alapján',
  );
  await answer.getByText('2 megállapítás, 1 forrás').first().click();
  await expect(answer).not.toContainText('vastablett');

  const activity = page.getByRole('region', {
    name: 'Hogyan készült a válasz',
  });
  await activity.getByRole('button').click();
  await expect(activity).toContainText(
    'Kiválasztotta: laborértelmező, dietetikus',
  );
  await expect(activity).toContainText('mert gyógyszert javasolt volna');

  // One of them fails: the other's answer is shown, and it says who is missing.
  await page.getByRole('button', { name: 'Új beszélgetés' }).click();
  await field.fill('szimulált kiesés');
  await field.press('Enter');
  await expect(answer).toContainText('Most nem válaszolt');
  await expect(answer).toContainText('ferritin 11 µg/l');

  // No safety check, no answer.
  await page.getByRole('button', { name: 'Új beszélgetés' }).click();
  await field.fill('szimulált ellenőrzési hiba');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText(
    'A választ nem tudtuk ellenőrizni',
  );
  await expect(answer).toHaveCount(0);

  const history = await openConversations(page);
  await expect(history.getByText('Konzílium,')).toHaveCount(3);
});

test('a failed question can be tried again', async ({ page }) => {
  await register(page, uniqueEmail());
  await page.goto('/consult');
  await page.getByRole('button', { name: 'Egy szakértő' }).click();
  const field = page.getByLabel('Kérdés, a válaszadó: háziorvos');
  await field.fill('szimulált hiba');
  await page.getByRole('button', { name: 'Küldés' }).click();

  // The first question asks for the consent that covers questions too.
  const consent = page.getByRole('dialog', {
    name: 'Mielőtt az AI az adataiddal dolgozik',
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
  await expect(page.getByRole('heading', { name: 'Háziorvos' })).toBeVisible();
  await expect(page).toHaveURL('/consult');
});
