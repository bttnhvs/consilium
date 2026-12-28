import {
  groupChips,
  inGroup,
  parseGroup,
  parsePeriod,
  parseSpecialty,
  periodStart,
  toSearchQuery,
} from './search-params';

const TODAY = new Date(2026, 4, 31);

describe('search params', () => {
  it('ignores unknown filter values in the URL', () => {
    expect(parseGroup('nope')).toBe('all');
    expect(parsePeriod('nope')).toBeNull();
    expect(parseSpecialty('nope')).toBeNull();
    expect(parseSpecialty(undefined)).toBeNull();
    expect(parseSpecialty('cardiology')).toBe('cardiology');
  });

  it('counts a period back without skipping a short month', () => {
    expect(periodStart('3m', TODAY)).toBe('2026-02-28');
    expect(periodStart('1y', TODAY)).toBe('2025-05-31');
    expect(periodStart('5y', new Date(2026, 0, 5))).toBe('2021-01-05');
  });

  it('builds the API query, or nothing for a blank search', () => {
    expect(toSearchQuery('  ', null, null, TODAY)).toBeNull();
    expect(toSearchQuery(undefined, null, null, TODAY)).toBeNull();
    expect(toSearchQuery(' tsh ', null, null, TODAY)).toEqual({ q: 'tsh' });
    expect(toSearchQuery('tsh', 'laboratory', '1y', TODAY)).toEqual({
      q: 'tsh',
      specialty: 'laboratory',
      from: '2025-05-31',
    });
  });

  it('shows chips for types with a hit and for the selected one', () => {
    const hits = [
      { docType: 'lab' as const },
      { docType: 'imaging_report' as const },
      { docType: 'imaging_image' as const },
      { docType: null },
    ];
    expect(groupChips(hits, 'discharge')).toEqual([
      { group: 'all', count: 4 },
      { group: 'lab', count: 1 },
      { group: 'discharge', count: 0 },
      { group: 'imaging', count: 2 },
      { group: 'other', count: 1 },
    ]);
    expect(inGroup(hits, 'imaging')).toHaveLength(2);
  });
});
