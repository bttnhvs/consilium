import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { AnswerCitationDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideActivity, LucideFileText } from '@lucide/angular';
import { HuDatePipe } from '../../../shared/ui/format/hu-date.pipe';

/** The source of a statement; opens the source panel. */
@Component({
  selector: 'hh-citation',
  imports: [TranslocoPipe, HuDatePipe, LucideActivity, LucideFileText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (series(); as s) {
      @if (s.count) {
        <button
          class="cite series"
          type="button"
          [attr.aria-label]="
            'consult.source.openSeries'
              | transloco
                : {
                    kind: ('measurements.kind.' + s.kind | transloco),
                    days: s.days,
                  }
          "
          (click)="opened.emit(s)"
        >
          <svg lucideActivity [size]="16" aria-hidden="true"></svg>
          <span class="t">{{
            'measurements.chartTitle'
              | transloco
                : {
                    kind: ('measurements.kind.' + s.kind | transloco),
                    days: s.days,
                  }
          }}</span>
        </button>
      } @else {
        <span class="cite gone">
          <svg lucideActivity [size]="16" aria-hidden="true"></svg>
          {{ 'consult.source.seriesDeleted' | transloco }}
        </span>
      }
    } @else if (document(); as c) {
      <button
        class="cite"
        type="button"
        [attr.aria-label]="
          'consult.source.open'
            | transloco
              : {
                  title: c.title,
                  date: c.documentDate | huDate: 'long',
                  n: c.page,
                }
        "
        (click)="opened.emit(c)"
      >
        <svg lucideFileText [size]="16" aria-hidden="true"></svg>
        <span class="t">
          {{ 'documents.type.' + (c.docType ?? 'unknown') | transloco
          }}{{ c.documentDate ? ', ' : '' }}{{ c.documentDate | huDate }}
        </span>
        <span class="pg">{{ 'sources.page' | transloco: { n: c.page } }}</span>
      </button>
    } @else {
      <span class="cite gone">
        <svg lucideFileText [size]="16" aria-hidden="true"></svg>
        {{ 'consult.source.deleted' | transloco }}
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
    }
    .cite {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      max-width: 100%;
      min-height: 32px;
      padding: 2px 10px 2px 8px;
      border: 1px solid var(--hh-line-control);
      border-left: 3px solid var(--hh-accent);
      border-radius: 2px var(--hh-radius-sm) var(--hh-radius-sm) 2px;
      background: var(--hh-surface);
      color: var(--hh-ink);
      font-size: var(--hh-text-sm);
      font-weight: var(--hh-weight-semibold);
      line-height: 1.2;
      text-align: left;
    }
    button.cite:hover {
      background: var(--hh-accent-soft);
    }
    .series {
      border-left-color: var(--hh-info);
    }
    svg {
      flex: none;
    }
    .t {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pg {
      color: var(--hh-ink-3);
      font-weight: var(--hh-weight-regular);
      white-space: nowrap;
    }
    .gone {
      border-style: dashed;
      border-color: var(--hh-line-strong);
      color: var(--hh-ink-3);
    }
    @container app (max-width: 899px) {
      button.cite {
        min-height: 44px;
      }
    }
  `,
})
export class CitationComponent {
  /** Null: the document was deleted. */
  readonly citation = input.required<AnswerCitationDto | null>();
  readonly opened = output<AnswerCitationDto>();

  protected readonly document = computed(() => {
    const citation = this.citation();
    return citation?.type === 'document' ? citation : null;
  });
  protected readonly series = computed(() => {
    const citation = this.citation();
    return citation?.type === 'measurements' ? citation : null;
  });
}
