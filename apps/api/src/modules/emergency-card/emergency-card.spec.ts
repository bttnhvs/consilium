import { PDFDocument } from '@cantoo/pdf-lib';
import type { ProfileDto } from '@consilium/shared';
import { emergencyCard } from './emergency-card';
import { emergencyPdf } from './emergency-pdf';

const empty: ProfileDto = {
  birthDate: null,
  sex: null,
  heightCm: null,
  bloodType: null,
  conditions: [],
  allergies: [],
  medications: [],
  suggestions: [],
};
const medication = {
  id: 'm',
  name: 'Kitalált tabletta',
  kind: 'drug' as const,
  activeIngredient: null,
  dose: '5 mg',
  schedule: null,
  startDate: null,
  endDate: null,
};
const linesOf = (profile: ProfileDto, row: string) =>
  emergencyCard(profile, '2027-01-02').rows.find((r) => r.row === row)?.lines;

describe('emergencyCard', () => {
  it('says "not given" and never "no allergies"', () => {
    for (const { lines } of emergencyCard(empty, '2027-01-02').rows) {
      expect(lines).toEqual(['Nincs megadva / Not given']);
    }
  });

  it('leaves out only medicines that ended', () => {
    const profile = {
      ...empty,
      medications: [
        medication,
        { ...medication, name: 'Mai utolsó', endDate: '2027-01-02' },
        { ...medication, name: 'Régi', endDate: '2027-01-01' },
      ],
    };
    expect(linesOf(profile, 'medications')).toEqual([
      'Kitalált tabletta, 5 mg',
      'Mai utolsó, 5 mg',
    ]);
  });

  it('marks the blood type as self-reported', () => {
    expect(linesOf({ ...empty, bloodType: 'A+' }, 'bloodType')).toEqual([
      'A+ (saját közlés / self-reported)',
    ]);
  });

  it('sets a page, and a second one rather than cutting a long list', async () => {
    const own = { name: '', contactName: 'Ő Űr', contactPhone: '' };
    const pages = async (count: number) => {
      const profile = {
        ...empty,
        medications: Array.from({ length: count }, () => medication),
      };
      const pdf = await emergencyPdf(emergencyCard(profile, '2027-01-02'), own);
      return (await PDFDocument.load(pdf)).getPageCount();
    };
    expect(await pages(3)).toBe(1);
    expect(await pages(50)).toBe(2);
  });
});
