import { TestBed } from '@angular/core/testing';
import { parseTheme, ThemeService } from './theme.service';

describe('ThemeService', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('parses stored values', () => {
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('sepia')).toBe('system');
    expect(parseTheme(null)).toBe('system');
  });

  it('sets and clears data-theme on <html>', () => {
    const service = TestBed.inject(ThemeService);

    service.use('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('consilium.theme')).toBe('dark');

    service.use('system');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(localStorage.getItem('consilium.theme')).toBeNull();
  });

  it('tells the browser which colour to draw around the page', () => {
    for (const scheme of ['light', 'dark']) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.dataset['scheme'] = scheme;
      document.head.append(meta);
    }
    const metas = [
      ...document.querySelectorAll<HTMLMetaElement>('meta[data-scheme]'),
    ];
    const service = TestBed.inject(ThemeService);

    service.use('dark');
    expect(metas.map((meta) => meta.media)).toEqual(['not all', 'all']);
    service.use('system');
    expect(metas.map((meta) => meta.media)).toEqual([
      '(prefers-color-scheme: light)',
      '(prefers-color-scheme: dark)',
    ]);
    metas.forEach((meta) => meta.remove());
  });
});
