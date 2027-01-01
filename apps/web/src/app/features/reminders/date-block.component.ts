import { currentTime } from '../../core/dates';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { formatDate } from '../../shared/ui/format/hu-date.pipe';

/** A small calendar leaf; the year only when it is not this one. */
@Component({
  selector: 'hh-date-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="sr-only">{{ view().full }}</span>
    <span aria-hidden="true">{{ view().month }}</span>
    <b aria-hidden="true">{{ view().day }}</b>
    @if (view().year; as year) {
      <span aria-hidden="true">{{ year }}</span>
    }
  `,
  styles: `
    :host {
      display: grid;
      flex: none;
      align-content: center;
      width: 52px;
      padding: 4px 0;
      border: 1px solid var(--hh-line);
      border-radius: var(--hh-radius-md);
      color: var(--hh-ink-2);
      font-size: 11px;
      font-weight: var(--hh-weight-semibold);
      line-height: 1.15;
      text-align: center;
    }
    b {
      color: var(--hh-ink);
      font-size: var(--hh-text-md);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class DateBlockComponent {
  readonly date = input.required<string>();
  private readonly locale = inject(LanguageService).locale;

  protected readonly view = computed(() => {
    const iso = this.date();
    const tag = this.locale() === 'en' ? 'en-GB' : 'hu-HU';
    const month = new Intl.DateTimeFormat(tag, {
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${iso}T12:00:00Z`));
    const year = iso.slice(0, 4);
    return {
      full: formatDate(iso, this.locale(), 'long'),
      month,
      day: Number(iso.slice(8, 10)),
      year: year === String(currentTime().getFullYear()) ? null : year,
    };
  });
}
