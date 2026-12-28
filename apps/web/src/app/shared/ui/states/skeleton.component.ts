import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  type OnInit,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

export interface SkeletonBlock {
  height: number;
  /** CSS width, e.g. '46%'. Full width when omitted. */
  width?: string;
}

/** Fast responses should not flash a skeleton (docs/ux/04-components.md). */
export const SKELETON_DELAY_MS = 400;

/** Loading placeholder shaped like the content it stands in for. */
@Component({
  selector: 'hh-skeleton',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-busy': 'true' },
  template: `
    <span class="sr-only" role="status">{{
      'states.loading' | transloco
    }}</span>
    @if (visible()) {
      <div class="skeleton" aria-hidden="true">
        @for (block of blocks(); track $index) {
          <div
            class="sk"
            [style.height.px]="block.height"
            [style.width]="block.width ?? '100%'"
          ></div>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .skeleton {
      display: grid;
      gap: 14px;
    }
    .sk {
      border-radius: 8px;
      background: linear-gradient(
        90deg,
        var(--hh-surface-2) 0%,
        color-mix(in srgb, var(--hh-surface-2) 50%, var(--hh-surface)) 50%,
        var(--hh-surface-2) 100%
      );
      background-size: 200% 100%;
      animation: shimmer 1.4s ease-in-out infinite;
    }
    @keyframes shimmer {
      from {
        background-position: 100% 0;
      }
      to {
        background-position: -100% 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .sk {
        animation: none;
      }
    }
  `,
})
export class SkeletonComponent implements OnInit {
  readonly blocks = input.required<readonly SkeletonBlock[]>();
  readonly delayMs = input(SKELETON_DELAY_MS);
  protected readonly visible = signal(false);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const timer = setTimeout(() => this.visible.set(true), this.delayMs());
    this.destroyRef.onDestroy(() => clearTimeout(timer));
  }
}
