import {
  FORM_FIELDS,
  localDateTime,
  readForm,
  timeOfDay,
} from './reading-form';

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

describe('sleep and steps', () => {
  it('stores hours and minutes as minutes', () => {
    expect(
      readForm(FORM_FIELDS.sleep, { sleep_hours: '7', sleep_rest: '20' }),
    ).toEqual({ values: { sleep_minutes: 440 }, errors: {} });
    expect(readForm(FORM_FIELDS.sleep, { sleep_hours: '8' }).values).toEqual({
      sleep_minutes: 480,
    });
  });

  it('refuses no sleep at all, and parts of an hour or a step', () => {
    expect(readForm(FORM_FIELDS.sleep, { sleep_hours: '0' }).errors).toEqual({
      sleep_hours: 'required',
    });
    expect(readForm(FORM_FIELDS.sleep, { sleep_hours: '7,5' }).errors).toEqual({
      sleep_hours: 'range',
    });
    expect(readForm(FORM_FIELDS.steps, { steps: '8.404' }).errors).toEqual({
      steps: 'range',
    });
  });

  it('puts a day at noon, but never in the future', () => {
    const now = new Date(2026, 10, 17, 9, 30);
    expect(timeOfDay('2026-11-17', now)).toEqual(now);
    expect(timeOfDay('2026-11-16', now)).toEqual(new Date(2026, 10, 16, 12));
  });
});

it('formats the local time for the input', () => {
  expect(localDateTime(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05T07:03');
});
