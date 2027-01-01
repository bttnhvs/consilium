import { localToday } from '../../core/dates';
import { ageOn, parseWhole } from './profile-rules';

it('counts whole years, with the birthday itself', () => {
  expect(ageOn('1990-04-12', '2026-04-11')).toBe(35);
  expect(ageOn('1990-04-12', '2026-04-12')).toBe(36);
  expect(ageOn('2000-02-29', '2025-02-28')).toBe(24);
});

it('uses the local calendar day', () => {
  expect(localToday(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
});

it('reads optional whole numbers', () => {
  expect(parseWhole(' ', 30, 250)).toBeNull();
  expect(parseWhole(' 168 ', 30, 250)).toBe(168);
  for (const bad of ['16', '1,68', '168 cm', '-168', '1e2']) {
    expect([bad, parseWhole(bad, 30, 250)]).toEqual([bad, 'invalid']);
  }
});
