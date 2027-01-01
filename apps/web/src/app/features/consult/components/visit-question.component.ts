import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
} from '@angular/core';
import type { VisitQuestionInput } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCheck, LucidePlus } from '@lucide/angular';
import { ApiClient } from '../../../core/api/api-client';
import { toClientError } from '../../../core/api/api-error';
import { ToastService } from '../../../shared/ui/toast/toast.service';

/** A question for the doctor; one tap puts it on the visit summary. */
@Component({
  selector: 'hh-visit-question',
  imports: [TranslocoPipe, LucideCheck, LucidePlus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span>{{ text() }}</span>
    @if (added()) {
      <span class="tag tag-ok" role="status">
        <svg lucideCheck [size]="14" aria-hidden="true"></svg>
        {{ 'consult.answer.questionAdded' | transloco }}
      </span>
    } @else {
      <button
        class="btn btn-quiet btn-sm"
        type="button"
        [disabled]="saving()"
        [attr.aria-label]="
          'consult.answer.addQuestionFor' | transloco: { text: text() }
        "
        (click)="add()"
      >
        <svg lucidePlus [size]="16" aria-hidden="true"></svg>
        {{ 'consult.answer.addQuestion' | transloco }}
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 2px 8px;
    }
  `,
})
export class VisitQuestionComponent {
  readonly text = input.required<string>();

  private readonly api = inject(ApiClient);
  private readonly toasts = inject(ToastService);
  protected readonly added = signal(false);
  protected readonly saving = signal(false);

  protected async add(): Promise<void> {
    const question: VisitQuestionInput = {
      text: this.text().trim().slice(0, 500),
      fromConsult: true,
    };
    this.saving.set(true);
    try {
      await this.api.post('/visit-questions', question);
      this.added.set(true);
      this.toasts.show('consult.answer.questionSaved');
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    }
    this.saving.set(false);
  }
}
