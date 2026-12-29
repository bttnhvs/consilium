import { parseImport, guessRoles } from './parse-import';
import { decodeText, readCsv } from './read-csv';

const NOW = new Date('2026-11-17T20:00:00Z');
const options = { timeZone: 'Europe/Budapest' };
const parse = (text: string, more = {}) =>
  parseImport(text, { ...options, ...more }, NOW);

describe('readCsv', () => {
  it('finds the separator and keeps quoted cells together', () => {
    const rows = readCsv('a;"b; ""c""";d\r\n\r\n1;2,5;"x\ny"\r\n3;4;5');
    expect(rows).toEqual([
      { line: 1, cells: ['a', 'b; "c"', 'd'] },
      { line: 3, cells: ['1', '2,5', 'x\ny'] },
      { line: 5, cells: ['3', '4', '5'] },
    ]);
  });

  it('reads the windows-1250 files of Hungarian spreadsheets', () => {
    expect(decodeText(Buffer.from([0x69, 0x64, 0xf5]))).toBe('idő');
    expect(decodeText(Buffer.from('\ufeffidő', 'utf8'))).toBe('idő');
  });
});

describe('guessRoles', () => {
  it.each([
    [
      ['Mérés ideje', 'SYS (mmHg)', 'DIA (mmHg)', 'Pulzus', 'Megjegyzés'],
      ['when', 'bp_systolic', 'bp_diastolic', 'heart_rate', 'skip'],
    ],
    [
      ['Date', 'Time', 'Systolic (mmHg)', 'Diastolic (mmHg)', 'Pulse (bpm)'],
      ['when', 'time', 'bp_systolic', 'bp_diastolic', 'heart_rate'],
    ],
    [
      ['time', 'weight', 'height', 'bmi', 'fatRate', 'bodyWaterRate'],
      ['when', 'weight_kg', 'skip', 'skip', 'body_fat_pct', 'skip'],
    ],
    [
      ['Dátum', 'Testsúly (kg)', 'Testzsír (%)'],
      ['when', 'weight_kg', 'body_fat_pct'],
    ],
    [
      ['Date', 'Weight (lb)'],
      ['when', 'skip'],
    ],
  ])('%j', (names, roles) => {
    expect(guessRoles(names)).toEqual(roles);
  });
});

describe('parseImport', () => {
  it('reads blood pressure with local times and rounds like the display', () => {
    const { readings, problems } = parse(
      'Dátum;SYS;DIA;Pulzus\n2026.08.02. 7:12;121;78;66\n2026.12.02. 7:12;1;1;1',
    );
    expect(readings).toEqual([
      expect.objectContaining({
        measuredAt: new Date('2026-08-02T05:12:00Z'),
        values: { bp_systolic: 121, bp_diastolic: 78, heart_rate: 66 },
      }),
    ]);
    expect(problems).toEqual([{ line: 3, reason: 'future' }]);
  });

  it('uses winter time in winter and an offset when the file has one', () => {
    const { readings } = parse(
      'date,weight (kg)\n2026-01-10 07:00,"63,14"\n2026-01-11T07:00:00Z,63.2',
    );
    expect(readings.map((r) => [r.measuredAt.toISOString(), r.values])).toEqual(
      [
        ['2026-01-10T06:00:00.000Z', { weight_kg: 63.1 }],
        ['2026-01-11T07:00:00.000Z', { weight_kg: 63.2 }],
      ],
    );
  });

  it('joins separate date and time columns, 12-hour clocks too', () => {
    const { readings } = parse(
      'Date,Time,Pulse\n"Aug 2, 2026",7:12 PM,66\n3 Aug 2026,12:05 am,64',
    );
    expect(readings.map((r) => r.measuredAt.toISOString())).toEqual([
      '2026-08-02T17:12:00.000Z',
      '2026-08-02T22:05:00.000Z',
    ]);
  });

  it('asks for the date order only when no line decides it', () => {
    const file = 'date,pulse\n03/04/2026 7:00,60';
    expect(parse(file).dateOrderNeeded).toBe(true);
    expect(parse(file).dateOrder).toBeNull();
    const chosen = parse(file, { dateOrder: 'mdy' });
    expect(chosen.readings[0]?.measuredAt.toISOString()).toContain(
      '2026-03-04',
    );
    const decided = parse(`${file}\n25/04/2026 7:00,61`);
    expect(decided).toMatchObject({ dateOrderNeeded: false, dateOrder: 'dmy' });
  });

  it('names the line and the reason of what it cannot use', () => {
    const { readings, problems } = parse(
      [
        'date,sys,dia,pulse',
        ',120,80,60',
        'tegnap,120,80,60',
        '2026-02-31,120,80,60',
        '2026-02-01,,,',
        '2026-02-01,400,80,60',
        '2026-02-01,120,,60',
        '2026-02-01,80,120,60',
      ].join('\n'),
    );
    expect(readings).toEqual([]);
    expect(problems.map((p) => p.reason)).toEqual([
      'missing_date',
      'unknown_date',
      'unknown_date',
      'no_value',
      'out_of_range',
      'incomplete_pressure',
      'swapped_pressure',
    ]);
  });

  it('takes a body fat of 0 as not measured', () => {
    expect(
      parse('date,weight,fat\n2026-02-01,63,0').readings[0]?.values,
    ).toEqual({ weight_kg: 63 });
  });

  it('follows the roles the user chose', () => {
    const { readings } = parse('nap,x\n2026-02-01,63', {
      roles: ['when', 'weight_kg'],
    });
    expect(readings[0]?.values).toEqual({ weight_kg: 63 });
  });

  it('is not slowed down by a file made for that', () => {
    const spaces = ' '.repeat(5000);
    const started = performance.now();
    expect(
      parse(`date,weight\n2026-01-01 10:00${spaces}x,63`).problems[0]?.reason,
    ).toBe('unknown_date');
    const wide = parse(`date${';'.repeat(200_000)}\n${'1\n'.repeat(19_000)}`);
    expect(wide.columns).toHaveLength(100);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('survives an empty file', () => {
    expect(parse('')).toMatchObject({ columns: [], readings: [] });
  });
});
