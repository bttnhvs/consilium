import { userInitials } from './user-initials';

describe('userInitials', () => {
  it('uses the first letters of a dotted name', () => {
    expect(userInitials('eszter.szabo@example.com')).toBe('ES');
    expect(userInitials('őszike_ünige@example.com')).toBe('ŐÜ');
  });

  it('uses the first two letters of a single word', () => {
    expect(userInitials('demo@example.com')).toBe('DE');
    expect(userInitials('x1@example.com')).toBe('X');
  });

  it('falls back to a question mark', () => {
    expect(userInitials('123@example.com')).toBe('?');
    expect(userInitials(null)).toBe('?');
  });
});
