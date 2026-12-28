import { inject, Pipe, type PipeTransform } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';

export type DateStyle = 'short' | 'long';

/**
 * Calendar dates (YYYY-MM-DD) in the UI language, per
 * docs/ux/03-design-system.md: "2026. okt. 14." in compact places,
 * "2026. október 14." in sentences. Never string concatenation.
 */
export function formatDate(
  iso: string,
  locale: string,
  style: DateStyle,
): string {
  const tag = locale === 'en' ? 'en-GB' : 'hu-HU';
  // Noon UTC keeps the calendar day in every time zone.
  const date = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return new Intl.DateTimeFormat(tag, {
    year: 'numeric',
    month: style === 'short' ? 'short' : 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Impure on purpose: re-renders when the UI language changes. */
@Pipe({ name: 'huDate', pure: false })
export class HuDatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(
    value: string | null | undefined,
    style: DateStyle = 'short',
  ): string {
    return value ? formatDate(value, this.language.locale(), style) : '';
  }
}

export function formatNumber(
  value: number,
  locale: string,
  digits?: number,
): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'hu-HU', {
    maximumFractionDigits: digits ?? 3,
  }).format(value);
}

/** "75–250", "< 3,4", "> 60"; empty when the lab printed no range. */
export function formatRange(
  low: number | null,
  high: number | null,
  locale: string,
): string {
  const n = (x: number) => formatNumber(x, locale);
  if (low !== null && high !== null) return `${n(low)}–${n(high)}`;
  if (high !== null) return `< ${n(high)}`;
  return low !== null ? `> ${n(low)}` : '';
}

/** Decimal comma in Hungarian ("63,1"), dot in English. */
@Pipe({ name: 'huNumber', pure: false })
export class HuNumberPipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: number | null | undefined, digits?: number): string {
    return value == null
      ? ''
      : formatNumber(value, this.language.locale(), digits);
  }
}
