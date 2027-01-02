import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { readPreference, writePreference } from '../storage/local-preference';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'consilium.theme';

export function parseTheme(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

/**
 * tokens.css follows the OS setting unless <html data-theme> is set, so
 * "system" means removing the attribute.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<ThemePreference>('system');

  readonly preference = this.current.asReadonly();

  init(): void {
    this.apply(parseTheme(readPreference(STORAGE_KEY)));
  }

  use(preference: ThemePreference): void {
    writePreference(STORAGE_KEY, preference === 'system' ? null : preference);
    this.apply(preference);
  }

  private apply(preference: ThemePreference): void {
    this.current.set(preference);
    const root = this.document.documentElement;
    if (preference === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', preference);
    }
    // The bar around the page: of the browser, or of the installed app.
    for (const meta of this.document.querySelectorAll<HTMLMetaElement>(
      'meta[name="theme-color"]',
    )) {
      const scheme = meta.dataset['scheme'];
      meta.media =
        preference === 'system'
          ? `(prefers-color-scheme: ${scheme})`
          : preference === scheme
            ? 'all'
            : 'not all';
    }
  }
}
