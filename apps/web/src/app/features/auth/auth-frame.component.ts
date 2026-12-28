import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideTestTube } from '@lucide/angular';

/**
 * Single-column frame for the sign-in screens: brand, heading, lead and
 * the projected form. Not designed in docs/ux yet; built from the tokens
 * and the prototype primitives (see docs/ux/05-screens.md, Sign-in).
 */
@Component({
  selector: 'hh-auth-frame',
  imports: [TranslocoPipe, LucideTestTube],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="auth" id="main" tabindex="-1">
      <div class="auth-inner">
        <p class="brand">
          <span class="brand-mark" aria-hidden="true">
            <svg lucideTestTube [size]="16"></svg>
          </span>
          {{ 'app.name' | transloco }}
        </p>
        <section class="panel auth-card" [attr.aria-labelledby]="headingId">
          <header class="auth-head">
            @if (step()) {
              <p class="muted step">{{ step() }}</p>
            }
            <h1 [id]="headingId" tabindex="-1">{{ heading() }}</h1>
            <p class="muted">{{ lead() }}</p>
          </header>
          <ng-content />
        </section>
        <ng-content select="[hhAuthFooter]" />
      </div>
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100%;
      background: var(--hh-bg);
    }
    .auth {
      display: grid;
      justify-items: center;
      padding: 32px 16px 48px;
    }
    .auth-inner {
      width: 100%;
      max-width: 420px;
      display: grid;
      gap: 20px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: var(--hh-weight-bold);
      font-size: var(--hh-text-md);
    }
    .brand-mark {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: var(--hh-accent);
      color: var(--hh-accent-ink);
      display: grid;
      place-items: center;
    }
    .auth-card {
      display: grid;
      gap: 20px;
      padding: 20px 16px;
    }
    .auth-head {
      display: grid;
      gap: 6px;
    }
    .step {
      font-size: var(--hh-text-sm);
    }
    .auth-head h1 {
      font-size: var(--hh-text-xl);
    }
    @media (min-width: 480px) {
      .auth {
        padding-top: 72px;
      }
      .auth-card {
        padding: 28px 28px 24px;
      }
    }
  `,
})
export class AuthFrameComponent {
  readonly heading = input.required<string>();
  readonly lead = input.required<string>();
  /** "1. lépés a 2-ből", above the heading. */
  readonly step = input<string>();
  protected readonly headingId = 'auth-heading';
}
