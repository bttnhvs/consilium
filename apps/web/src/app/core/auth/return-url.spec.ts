import { safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it('keeps in-app paths', () => {
    expect(safeReturnUrl('/documents')).toBe('/documents');
    expect(safeReturnUrl('/labs?analyte=tsh')).toBe('/labs?analyte=tsh');
  });

  it('rejects anything that could leave the app', () => {
    for (const value of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      'documents',
    ]) {
      expect(safeReturnUrl(value), value).toBe('/');
    }
  });

  it('does not loop back to the sign-in pages', () => {
    expect(safeReturnUrl('/login')).toBe('/');
    expect(safeReturnUrl('/register?x=1')).toBe('/');
  });

  it('falls back to the overview when missing', () => {
    expect(safeReturnUrl(null)).toBe('/');
    expect(safeReturnUrl(undefined)).toBe('/');
    expect(safeReturnUrl('')).toBe('/');
  });
});
