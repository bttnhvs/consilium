import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { LabInsightDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideTestTube } from '@lucide/angular';
import { HuDatePipe, HuNumberPipe } from '../../shared/ui/format/hu-date.pipe';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { InsightText } from '../insights/insight-text.service';
import { news, worthShowing } from '../insights/insight-view';

/** The newest thing a document changed, at the top of the overview. */
@Component({
  selector: 'hh-insight-block',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    HuNumberPipe,
    SourceLinkComponent,
    LucideTestTube,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="insight" aria-labelledby="insight-title">
      <svg lucideTestTube aria-hidden="true"></svg>
      <div class="text">
        <h2 id="insight-title">{{ text.title(insight()) }}</h2>
        <ul>
          @for (row of rows(); track row.key) {
            <li>
              <b>{{ text.name(row) }}</b>: {{ row.from | huNumber }} →
              {{ row.to | huNumber }} {{ row.unit }}, {{ text.note(row) }}
            </li>
          }
        </ul>
        <p>
          {{ insight().documentDate | huDate }}
          @if (worthShowing()) {
            {{ 'insights.showDoctor' | transloco }}
          }
        </p>
        <hh-source-link
          [documentId]="insight().documentId"
          [title]="insight().documentTitle"
          [page]="rows()[0]?.page ?? null"
        />
      </div>
      <div class="actions">
        <a
          class="btn btn-secondary btn-sm"
          routerLink="/labs"
          [queryParams]="{ analyte: rows()[0]?.key }"
          >{{ 'insights.openLabs' | transloco }}</a
        >
        <button
          class="btn btn-secondary btn-sm"
          type="button"
          (click)="text.ask(insight())"
        >
          {{ 'insights.ask' | transloco }}
        </button>
        <a class="btn btn-quiet btn-sm" routerLink="/insights">{{
          'dashboard.insight.all' | transloco
        }}</a>
        <button
          class="btn btn-quiet btn-sm"
          type="button"
          (click)="hide.emit()"
        >
          {{ 'insights.hide' | transloco }}
        </button>
      </div>
    </section>
  `,
  styles: `
    .insight {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 12px 14px;
      align-items: start;
      padding: 16px;
      border: 1px solid color-mix(in srgb, var(--hh-warn) 30%, transparent);
      border-radius: var(--hh-radius-lg);
      background: var(--hh-warn-soft);
    }
    .insight > svg {
      margin-top: 2px;
      color: var(--hh-warn);
    }
    .text {
      display: grid;
      justify-items: start;
      gap: 6px;
      overflow-wrap: anywhere;
    }
    h2 {
      font-size: var(--hh-text-md);
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .actions {
      grid-column: 2;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .actions .btn-secondary {
      background: transparent;
    }
    @container app (max-width: 599px) {
      .actions {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class InsightBlockComponent {
  readonly insight = input.required<LabInsightDto>();
  readonly hide = output();

  protected readonly text = inject(InsightText);
  /** The overview names the most important ones; the rest is one tap away. */
  protected readonly rows = computed(() => news(this.insight()).slice(0, 3));
  protected readonly worthShowing = computed(() =>
    worthShowing(this.insight()),
  );
}
