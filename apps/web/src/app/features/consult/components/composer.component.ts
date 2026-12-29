import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  effect,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { QUESTION_MAX_LENGTH } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideSend } from '@lucide/angular';

const MAX_HEIGHT = 140;

/** The question field: Enter sends, Shift+Enter is a new line. */
@Component({
  selector: 'hh-composer',
  imports: [TranslocoPipe, LucideSend],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="submit($event)">
      <label class="sr-only" for="question">{{ label() }}</label>
      <textarea
        #field
        id="question"
        rows="1"
        [attr.maxlength]="maxLength"
        [placeholder]="placeholder()"
        [value]="text()"
        [disabled]="disabled()"
        (input)="text.set(field.value)"
        (keydown.enter)="onEnter($event)"
      ></textarea>
      <button
        class="btn btn-primary"
        type="submit"
        [disabled]="disabled()"
        [attr.aria-label]="'consult.composer.send' | transloco"
      >
        <svg lucideSend aria-hidden="true"></svg>
      </button>
    </form>
  `,
  styles: `
    form {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      padding: 10px 12px;
      border-top: 1px solid var(--hh-line);
      background: var(--hh-surface);
    }
    textarea {
      flex: 1;
      min-width: 0;
      min-height: var(--hh-touch-target);
      padding: 10px 14px;
      border: 1px solid var(--hh-line-control);
      border-radius: var(--hh-radius-md);
      background: var(--hh-surface);
      line-height: 1.35;
      resize: none;
    }
    textarea:disabled {
      background: var(--hh-surface-2);
    }
  `,
})
export class ComposerComponent {
  readonly text = model('');
  readonly label = input.required<string>();
  readonly placeholder = input.required<string>();
  readonly disabled = input(false);
  readonly send = output<string>();

  protected readonly maxLength = QUESTION_MAX_LENGTH;
  private readonly field =
    viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  constructor() {
    // Grows with the text, up to a few lines.
    effect(() => {
      const text = this.text();
      const field = this.field().nativeElement;
      if (field.value !== text) field.value = text;
      field.style.height = 'auto';
      field.style.height = `${Math.min(field.scrollHeight + 2, MAX_HEIGHT)}px`;
    });
  }

  focus(): void {
    this.field().nativeElement.focus();
  }

  protected onEnter(event: Event): void {
    const { shiftKey, isComposing } = event as KeyboardEvent;
    if (!shiftKey && !isComposing) this.submit(event);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const question = this.text().trim();
    if (question && !this.disabled()) this.send.emit(question);
  }
}
