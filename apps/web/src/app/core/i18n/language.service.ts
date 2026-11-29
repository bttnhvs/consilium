import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { type Locale, localeSchema } from '@consilium/shared';
import { TranslocoService } from '@jsverse/transloco';
import { readPreference, writePreference } from '../storage/local-preference';

const STORAGE_KEY = 'consilium.locale';

/** Picks the UI language: saved choice, then the browser, then Hungarian. */
export function initialLocale(
  saved: string | null,
  browserLanguages: readonly string[],
): Locale {
  const fromSaved = localeSchema.safeParse(saved);
  if (fromSaved.success) {
    return fromSaved.data;
  }
  for (const tag of browserLanguages) {
    const parsed = localeSchema.safeParse(tag.slice(0, 2).toLowerCase());
    if (parsed.success) {
      return parsed.data;
    }
  }
  return 'hu';
}

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<Locale>('hu');

  readonly locale = this.current.asReadonly();

  init(): void {
    const browser = this.document.defaultView?.navigator.languages ?? [];
    this.apply(initialLocale(readPreference(STORAGE_KEY), browser));
  }

  /** Changes the UI language and remembers it in this browser. */
  use(locale: Locale): void {
    writePreference(STORAGE_KEY, locale);
    this.apply(locale);
  }

  private apply(locale: Locale): void {
    this.current.set(locale);
    this.transloco.setActiveLang(locale);
    this.document.documentElement.lang = locale;
  }
}
