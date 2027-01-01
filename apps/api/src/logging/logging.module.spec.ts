import { pathOnly } from './logging.module';

describe('pathOnly', () => {
  it('logs neither a search term nor the token of a shared link', () => {
    expect(pathOnly('/api/v1/search?q=ferritin')).toBe('/api/v1/search');
    expect(pathOnly('/api/v1/public/shares/abc123')).toBe(
      '/api/v1/public/shares/…',
    );
    expect(pathOnly('/api/v1/public/shares/abc123/documents/1/file?x')).toBe(
      '/api/v1/public/shares/…/documents/1/file',
    );
    expect(pathOnly('/s/abc123')).toBe('/s/…');
    expect(pathOnly('/api/v1/shares/1')).toBe('/api/v1/shares/1');
  });
});
