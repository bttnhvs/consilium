import { pathOnly } from './logging.module';

describe('pathOnly', () => {
  it('drops the query string so search terms are never logged', () => {
    expect(pathOnly('/api/v1/search?q=pajzsmirigy')).toBe('/api/v1/search');
  });

  it('keeps plain paths and handles a missing url', () => {
    expect(pathOnly('/api/v1/health')).toBe('/api/v1/health');
    expect(pathOnly(undefined)).toBe('');
  });
});
