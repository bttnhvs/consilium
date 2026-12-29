import { FORM_FIELDS, localDateTime, readForm } from './reading-form';

describe('readForm', () => {
  const pressure = FORM_FIELDS.blood_pressure;

  it('takes decimal commas and leaves out an empty optional field', () => {
    expect(
      readForm(FORM_FIELDS.weight, { weight_kg: ' 63,1 ', body_fat_pct: '' }),
    ).toEqual({ values: { weight_kg: 63.1 }, errors: {} });
  });

  it('asks about swapped numbers instead of storing them', () => {
    expect(
      readForm(pressure, { bp_systolic: '76', bp_diastolic: '118' }).errors,
    ).toEqual({ bp_diastolic: 'swapped' });
  });

  it('refuses missing, impossible and non-numeric values', () => {
    expect(
      readForm(pressure, { bp_diastolic: '8', heart_rate: 'hatvan' }).errors,
    ).toEqual({
      bp_systolic: 'required',
      bp_diastolic: 'range',
      heart_rate: 'range',
    });
  });
});

it('formats the local time for the input', () => {
  expect(localDateTime(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05T07:03');
});
