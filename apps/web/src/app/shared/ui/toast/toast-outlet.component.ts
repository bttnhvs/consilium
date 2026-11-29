import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ToastService } from './toast.service';

/** One live region, always in the DOM so screen readers pick up changes. */
@Component({
  selector: 'hh-toast-outlet',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="toast"
      role="status"
      aria-live="polite"
      [class.show]="!!toasts.toast()"
    >
      @if (toasts.toast(); as toast) {
        {{ toast.key | transloco: toast.params }}
      }
    </div>
  `,
  styles: `
    .toast {
      position: fixed;
      left: 50%;
      bottom: calc(var(--hh-tabbar-height) + 20px);
      z-index: 1100;
      max-width: calc(100% - 32px);
      padding: 10px 16px;
      border-radius: var(--hh-radius-md);
      background: var(--hh-ink);
      color: var(--hh-surface);
      font-size: var(--hh-text-sm);
      transform: translate(-50%, 16px);
      opacity: 0;
      pointer-events: none;
      transition:
        opacity var(--hh-duration-base) var(--hh-ease),
        transform var(--hh-duration-base) var(--hh-ease);
    }
    .toast.show {
      opacity: 1;
      transform: translate(-50%, 0);
    }
    @media (min-width: 900px) {
      .toast {
        bottom: 28px;
      }
    }
  `,
})
export class ToastOutletComponent {
  protected readonly toasts = inject(ToastService);
}
