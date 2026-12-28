import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { SEARCH_QUERY_MAX_LENGTH } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideSearch } from '@lucide/angular';

/** docs/ux/05-screens.md, screen 8: typing searches after this pause. */
export const SEARCH_DEBOUNCE_MS = 250;

/** The search box: in the top bar on wide screens, on the page on phones. */
@Component({
  selector: 'hh-search-field',
  imports: [TranslocoPipe, LucideSearch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form role="search" (submit)="submit($event)">
      <svg lucideSearch aria-hidden="true"></svg>
      <label class="sr-only" [attr.for]="inputId()">
        {{ 'shell.searchLabel' | transloco }}
      </label>
      <input
        type="search"
        autocomplete="off"
        [id]="inputId()"
        [maxLength]="maxLength"
        [value]="text()"
        [placeholder]="placeholder()"
        (input)="typed($event)"
      />
    </form>
  `,
  styles: `
    form {
      display: flex;
      align-items: center;
      gap: 8px;
      height: 44px;
      padding: 0 12px;
      border: 1px solid var(--hh-line-control);
      border-radius: var(--hh-radius-md);
      background: var(--hh-surface);
      color: var(--hh-ink-3);
    }
    form:focus-within {
      outline: 3px solid var(--hh-focus);
      outline-offset: 1px;
    }
    input {
      flex: 1;
      min-width: 0;
      align-self: stretch;
      border: 0;
      background: transparent;
      outline: none;
      color: var(--hh-ink);
    }
  `,
})
export class SearchFieldComponent {
  readonly inputId = input.required<string>();
  readonly placeholder = input.required<string>();
  /** The query in effect (from the URL). */
  readonly value = input('');
  /** Search while typing; otherwise only on Enter. */
  readonly live = input(true);
  /** The trimmed query to search for; may be empty. */
  readonly searched = output<string>();

  protected readonly maxLength = SEARCH_QUERY_MAX_LENGTH;
  protected readonly text = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const value = this.value();
      // Our own query coming back must not undo what was typed since then.
      if (value !== untracked(this.text).trim() && this.timer === undefined) {
        this.text.set(value);
      }
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected typed(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
    this.cancel();
    if (this.live()) {
      this.timer = setTimeout(() => this.emit(), SEARCH_DEBOUNCE_MS);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.emit();
  }

  private emit(): void {
    this.cancel();
    this.searched.emit(this.text().trim());
  }

  private cancel(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
