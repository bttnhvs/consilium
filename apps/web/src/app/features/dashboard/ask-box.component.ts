import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { QUESTION_MAX_LENGTH } from '@consilium/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LucideSend } from '@lucide/angular';

/** Takes the question to the consult screen, where the user sends it. */
@Component({
  selector: 'hh-ask-box',
  imports: [FormsModule, TranslocoPipe, LucideSend],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel panel-pad stack" aria-labelledby="ask-title">
      <h2 class="section-title" id="ask-title">
        {{ 'dashboard.ask.title' | transloco }}
      </h2>
      <form (ngSubmit)="open(text())">
        <label class="sr-only" for="ask-question">{{
          'dashboard.ask.label' | transloco
        }}</label>
        <input
          id="ask-question"
          class="input"
          name="question"
          autocomplete="off"
          [maxlength]="maxLength"
          [placeholder]="'dashboard.ask.placeholder' | transloco"
          [(ngModel)]="text"
        />
        <button
          class="btn btn-primary"
          type="submit"
          [attr.aria-label]="'insights.ask' | transloco"
        >
          <svg lucideSend aria-hidden="true"></svg>
        </button>
      </form>
      <div
        class="suggestions"
        role="group"
        [attr.aria-label]="'dashboard.ask.suggestions' | transloco"
      >
        @for (key of suggestions; track key) {
          <button type="button" (click)="openSuggestion(key)">
            {{ 'dashboard.ask.' + key | transloco }}
          </button>
        }
      </div>
    </section>
  `,
  styles: `
    form {
      display: flex;
      gap: 8px;
    }
    .input {
      flex: 1;
      min-width: 0;
    }
    .suggestions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .suggestions button {
      min-height: 44px;
      padding: 6px 14px;
      border: 1px dashed var(--hh-line-control);
      border-radius: var(--hh-radius-pill);
      background: transparent;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
      text-align: left;
    }
    .suggestions button:hover {
      border-style: solid;
      color: var(--hh-ink);
    }
  `,
})
export class AskBoxComponent {
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

  protected readonly maxLength = QUESTION_MAX_LENGTH;
  protected readonly suggestions = ['labs', 'visit'] as const;
  protected readonly text = signal('');

  protected openSuggestion(key: string): void {
    this.open(this.transloco.translate<string>(`dashboard.ask.${key}`));
  }

  protected open(text: string): void {
    const draft = text.trim();
    void this.router.navigate(['/consult'], draft ? { state: { draft } } : {});
  }
}
