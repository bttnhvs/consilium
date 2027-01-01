import { type SymptomInput, symptomInputSchema } from '@consilium/shared';
import type { SymptomsRepository } from './symptoms.repository';
import { SymptomsService } from './symptoms.service';

const entry = (text: string): SymptomInput => ({
  date: '2026-11-17',
  text,
  severity: 'mild',
  tags: ['csukló', 'csukló'],
});

function setup() {
  const add = vi.fn(async () => undefined);
  const update = vi.fn(async () => undefined);
  const repository = { add, update } as unknown as SymptomsRepository;
  return { service: new SymptomsService(repository), add };
}

describe('SymptomsService', () => {
  it.each([
    ['Este fejfájás, lefekvésre elmúlt.', null],
    ['Szorít a mellkasom és nem kapok levegőt.', 'physical'],
    ['Nem akarok élni.', 'crisis'],
  ] as const)('saves "%s" and answers %s', async (text, urgent) => {
    const { service, add } = setup();
    await expect(service.add('u', entry(text))).resolves.toEqual({ urgent });
    expect(add).toHaveBeenCalledWith(
      'u',
      expect.objectContaining({ text, tags: ['csukló'] }),
    );
  });

  it("does not touch someone else's entry", async () => {
    await expect(
      setup().service.update('u', 'x', entry('Fejfájás')),
    ).rejects.toMatchObject({ status: 404 });
  });
});

it('refuses a day to come and lower-cases tags', () => {
  expect(
    symptomInputSchema.safeParse({ ...entry('x'), date: '2999-01-01' }).success,
  ).toBe(false);
  expect(
    symptomInputSchema.parse({ ...entry('x'), tags: [' Fáradtság '] }).tags,
  ).toEqual(['fáradtság']);
});
