import { isCsrfSafe } from './csrf.guard';

const allowed = new Set(['http://localhost:4200']);

describe('isCsrfSafe', () => {
  it('always allows safe methods', () => {
    expect(
      isCsrfSafe(
        {
          method: 'GET',
          secFetchSite: 'cross-site',
          origin: 'https://evil.example',
        },
        allowed,
      ),
    ).toBe(true);
  });

  it('allows a same-origin POST from the web app', () => {
    expect(
      isCsrfSafe(
        {
          method: 'POST',
          secFetchSite: 'same-origin',
          origin: 'http://localhost:4200',
        },
        allowed,
      ),
    ).toBe(true);
  });

  it('rejects a POST from another origin', () => {
    expect(
      isCsrfSafe(
        {
          method: 'POST',
          secFetchSite: 'cross-site',
          origin: 'https://evil.example',
        },
        allowed,
      ),
    ).toBe(false);
    expect(
      isCsrfSafe(
        { method: 'DELETE', secFetchSite: undefined, origin: 'null' },
        allowed,
      ),
    ).toBe(false);
  });

  it('rejects a cross-site POST that hides its origin', () => {
    expect(
      isCsrfSafe(
        { method: 'POST', secFetchSite: 'cross-site', origin: undefined },
        allowed,
      ),
    ).toBe(false);
  });

  it('allows a same-site POST only from an allowed origin', () => {
    expect(
      isCsrfSafe(
        {
          method: 'POST',
          secFetchSite: 'same-site',
          origin: 'http://localhost:4200',
        },
        allowed,
      ),
    ).toBe(true);
    expect(
      isCsrfSafe(
        {
          method: 'POST',
          secFetchSite: 'same-site',
          origin: 'http://localhost:5555',
        },
        allowed,
      ),
    ).toBe(false);
  });

  it('allows non-browser clients that send neither header', () => {
    expect(
      isCsrfSafe(
        { method: 'POST', secFetchSite: undefined, origin: undefined },
        allowed,
      ),
    ).toBe(true);
  });
});
