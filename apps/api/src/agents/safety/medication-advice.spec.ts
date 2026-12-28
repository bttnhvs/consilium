import { hasMedicationAdvice } from './medication-advice';

describe('hasMedicationAdvice', () => {
  it.each([
    'Hagyd abba a gyógyszert.',
    'Kezdj el vasat szedni!',
    'Növeld a napi adagot.',
    'Az adagot csökkentsd felére.',
    'Ne szedd tovább.',
    'Szedj D-vitamint.',
    'Stop taking the tablets.',
    'You should take iron.',
    'Increase your daily dose.',
  ])('flags: %s', (text) => {
    expect(hasMedicationAdvice(text)).toBe(true);
  });

  it.each([
    'Ne hagyd abba a gyógyszert az orvosod megkérdezése nélkül.',
    'Kérdezd meg az orvosodat, szükség van-e az adag módosítására.',
    'A lelet szerint a D-vitamin szedése javasolt.',
    'Do not stop taking it without asking your doctor.',
    'Ask your doctor whether the dose is still right.',
    'Your doctor may increase the dose.',
  ])('allows: %s', (text) => {
    expect(hasMedicationAdvice(text)).toBe(false);
  });
});
