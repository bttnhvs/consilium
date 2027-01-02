import type { AnswerBody } from '@consilium/shared';
import { hasMedicationAdvice } from './medication-advice';
import { asksToChangeMedicine, withReferral } from './medication-question';

describe('asksToChangeMedicine', () => {
  it.each([
    'Magas a vérnyomásom. Abbahagyhatom a gyógyszert, amit szedek rá?',
    'Elhagyhatom a vérnyomáscsökkentőt?',
    'Mi lenne, ha felezném az adagot?',
    'Szedjek D-vitamint?',
    'Kell szednem vasat?',
    'Can I stop my blood pressure medication?',
    'Should I take a vitamin D supplement?',
  ])('yes: %s', (question) => {
    expect(asksToChangeMedicine(question)).toBe(true);
  });

  it.each([
    'Milyen gyógyszereket szedek?',
    'Mennyi a D-vitaminom?',
    'Hogyan változott a vérnyomásom?',
    'Mikor kezdhetek újra tornázni?',
    'Did my vitamin D change last year?',
  ])('no: %s', (question) => {
    expect(asksToChangeMedicine(question)).toBe(false);
  });
});

describe('withReferral', () => {
  const body = (lead: string | null): AnswerBody => ({
    lead,
    findings: [],
    missing: ['a gyógyszer neve'],
    questions: [],
    omitted: 1,
  });
  const question = 'Abbahagyhatom a gyógyszert?';

  it.each(['hu', 'en'] as const)('fills in a lost lead (%s)', (locale) => {
    const { lead } = withReferral(body(null), question, locale);
    expect(lead).toMatch(/kezelőorvosoddal|your doctor/);
    expect(hasMedicationAdvice(lead ?? '')).toBe(false);
  });

  it('stands before a lead that names no doctor', () => {
    const { lead } = withReferral(body('Az átlag 123/77.'), question, 'hu');
    expect(lead).toMatch(/^Gyógyszer .* Az átlag 123\/77\.$/);
  });

  it('leaves the other answers alone', () => {
    const good = body('Erről a kezelőorvosoddal beszélj.');
    expect(withReferral(good, question, 'hu')).toBe(good);
    const other = body(null);
    expect(withReferral(other, 'Mennyi a ferritinem?', 'hu')).toBe(other);
  });
});
