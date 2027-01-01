import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { locales } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideActivity,
  LucideFileText,
  LucideMessageSquare,
} from '@lucide/angular';
import { type ClientErrorCode, isClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { safeReturnUrl } from '../../core/auth/return-url';
import { LanguageService } from '../../core/i18n/language.service';
import { AuthFrameComponent } from '../auth/auth-frame.component';

/** The only entrance of the public demo (docs/ux/05-screens.md, Demo). */
@Component({
  selector: 'hh-start-page',
  imports: [
    TranslocoPipe,
    AuthFrameComponent,
    LucideActivity,
    LucideFileText,
    LucideMessageSquare,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hh-auth-frame
      [heading]="'demo.start.heading' | transloco"
      [lead]="'demo.start.lead' | transloco"
    >
      <ul>
        <li>
          <svg lucideFileText aria-hidden="true"></svg>
          {{ 'demo.start.documents' | transloco }}
        </li>
        <li>
          <svg lucideMessageSquare aria-hidden="true"></svg>
          {{ 'demo.start.consult' | transloco }}
        </li>
        <li>
          <svg lucideActivity aria-hidden="true"></svg>
          {{ 'demo.start.measurements' | transloco }}
        </li>
      </ul>
      @if (errorCode(); as code) {
        <p class="error" role="alert">{{ 'errors.' + code | transloco }}</p>
      }
      <button
        class="btn btn-primary"
        type="button"
        [disabled]="pending()"
        [attr.aria-busy]="pending()"
        (click)="enter()"
      >
        {{ 'demo.start.enter' | transloco }}
      </button>
      <p class="small muted">{{ 'demo.start.note' | transloco }}</p>
      <div hhAuthFooter class="foot">
        <div
          class="segmented"
          role="group"
          [attr.aria-label]="'settings.look.language' | transloco"
        >
          @for (locale of locales; track locale) {
            <button
              type="button"
              [lang]="locale"
              [attr.aria-pressed]="language.locale() === locale"
              (click)="language.use(locale)"
            >
              {{ 'languages.' + locale | transloco }}
            </button>
          }
        </div>
        @if (auth.options()?.sourceUrl; as url) {
          <a class="link" [href]="url" rel="noopener">{{
            'demo.start.source' | transloco
          }}</a>
        }
      </div>
    </hh-auth-frame>
  `,
  styleUrl: '../measurements/segmented.css',
  styles: `
    ul {
      display: grid;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      gap: 12px;
    }
    li svg {
      flex: none;
      margin-top: 2px;
      color: var(--hh-accent);
    }
    .error {
      color: var(--hh-critical);
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .foot .link {
      display: inline-flex;
      align-items: center;
      min-height: var(--hh-touch-target);
    }
  `,
})
export class StartPage {
  protected readonly auth = inject(AuthStore);
  protected readonly language = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly locales = locales;
  protected readonly pending = signal(false);
  protected readonly errorCode = signal<ClientErrorCode | null>(null);

  protected async enter(): Promise<void> {
    this.pending.set(true);
    this.errorCode.set(null);
    try {
      await this.auth.enterDemo();
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(safeReturnUrl(returnUrl));
    } catch (error) {
      this.errorCode.set(isClientError(error) ? error.code : 'internal_error');
    } finally {
      this.pending.set(false);
    }
  }
}
