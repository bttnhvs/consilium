import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type { DocumentExplanation } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideInfo,
  LucideRefreshCw,
  LucideStethoscope,
} from '@lucide/angular';

export type ExplainState = 'idle' | 'working' | 'failed';

/** "Közérthetően" (docs/ux/05-screens.md, document page, Phase 4). */
@Component({
  selector: 'hh-explanation',
  imports: [TranslocoPipe, LucideInfo, LucideRefreshCw, LucideStethoscope],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel panel-pad" aria-labelledby="explain-title">
      <h2 class="section-title" id="explain-title">
        {{ 'documents.explain.title' | transloco }}
      </h2>
      <div aria-live="polite">
        @if (explanation(); as explanation) {
          @for (paragraph of explanation.paragraphs; track $index) {
            <p>{{ paragraph }}</p>
          }
          @if (explanation.terms.length) {
            <h3>{{ 'documents.explain.terms' | transloco }}</h3>
            <dl>
              @for (item of explanation.terms; track $index) {
                <div>
                  <dt>{{ item.term }}</dt>
                  <dd>{{ item.meaning }}</dd>
                </div>
              }
            </dl>
          }
          <p class="note">{{ 'documents.explain.note' | transloco }}</p>
        } @else if (state() === 'working') {
          <p class="working">
            <span class="spinner" aria-hidden="true"></span>
            {{ 'documents.explain.working' | transloco }}
          </p>
        } @else if (state() === 'failed') {
          <p>{{ 'errors.ai_unavailable' | transloco }}</p>
        } @else {
          <p class="muted">{{ 'documents.explain.intro' | transloco }}</p>
        }
      </div>
      <div class="actions">
        @if (!explanation() && state() !== 'working') {
          <button
            class="btn btn-secondary"
            type="button"
            (click)="explain.emit()"
          >
            @if (state() === 'failed') {
              <svg lucideRefreshCw aria-hidden="true"></svg>
              {{ 'states.retry' | transloco }}
            } @else {
              <svg lucideInfo aria-hidden="true"></svg>
              {{ 'documents.explain.action' | transloco }}
            }
          </button>
        }
        <button class="btn btn-quiet" type="button" (click)="ask.emit()">
          <svg lucideStethoscope aria-hidden="true"></svg>
          {{ 'documents.explain.ask' | transloco }}
        </button>
      </div>
    </section>
  `,
  styles: `
    p {
      margin-top: 8px;
      max-width: 68ch;
      overflow-wrap: anywhere;
    }
    h3 {
      margin-top: 16px;
      font-size: var(--hh-text-base);
    }
    dl {
      margin: 0;
      overflow-wrap: anywhere;
    }
    dl > div {
      padding: 10px 0;
      border-bottom: 1px solid var(--hh-line);
    }
    dl > div:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }
    dt {
      font-weight: var(--hh-weight-semibold);
    }
    dd {
      margin: 2px 0 0;
      color: var(--hh-ink-2);
    }
    .note {
      margin-top: 12px;
      color: var(--hh-ink-3);
      font-size: var(--hh-text-xs);
    }
    .working {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
    }
    .spinner {
      flex: none;
      width: 14px;
      height: 14px;
      border: 2px solid var(--hh-info);
      border-right-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner {
        animation: none;
      }
    }
  `,
})
export class ExplanationComponent {
  readonly explanation = input.required<DocumentExplanation | null>();
  readonly state = input<ExplainState>('idle');
  readonly explain = output();
  /** "Kérdezz erről": opens the consult page with a question filled in. */
  readonly ask = output();
}
