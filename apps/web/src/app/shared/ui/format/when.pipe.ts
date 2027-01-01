import { currentTime } from '../../../core/dates';
import { inject, Pipe, type PipeTransform } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';

const dayNumber = (date: Date) =>
  Math.round(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );

/**
 * When something was measured, on the clock of the reader: "ma 7:21",
 * "tegnap 7:13", "nov. 15. 7:11"; with the year when it is not this one.
 */
export function formatWhen(iso: string, locale: string, now: Date): string {
  const tag = locale === 'en' ? 'en-GB' : 'hu-HU';
  const date = new Date(iso);
  const time = new Intl.DateTimeFormat(tag, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
  const days = dayNumber(date) - dayNumber(now);
  if (days === 0 || days === -1) {
    const day = new Intl.RelativeTimeFormat(tag, { numeric: 'auto' });
    return `${day.format(days, 'day')} ${time}`;
  }
  const day = new Intl.DateTimeFormat(tag, {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  }).format(date);
  return `${day} ${time}`;
}

/** Impure on purpose: re-renders when the UI language changes. */
@Pipe({ name: 'when', pure: false })
export class WhenPipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(iso: string | null | undefined): string {
    return iso ? formatWhen(iso, this.language.locale(), currentTime()) : '';
  }
}
