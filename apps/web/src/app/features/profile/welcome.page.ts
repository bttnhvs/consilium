import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  type OnInit,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProfileBasics } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCamera, LucideChevronRight, LucideHouse } from '@lucide/angular';
import {
  type ClientErrorCode,
  errorMessageKey,
  toClientError,
} from '../../core/api/api-error';
import { AuthFrameComponent } from '../auth/auth-frame.component';
import { BasicsFormComponent } from './basics-form.component';
import { ProfileApi } from './profile.api';

/** docs/ux/05-screens.md, screen 11: two short steps after registration. */
@Component({
  selector: 'hh-welcome-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    AuthFrameComponent,
    BasicsFormComponent,
    LucideCamera,
    LucideChevronRight,
    LucideHouse,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (step() === 1) {
      <hh-auth-frame
        [step]="'welcome.step' | transloco: { n: 1 }"
        [heading]="'welcome.basics.heading' | transloco"
        [lead]="'welcome.basics.lead' | transloco"
      >
        @if (errorCode(); as code) {
          <p class="alert alert-critical" role="alert">
            {{ errorMessageKey(code) | transloco }}
          </p>
        }
        @if (basics(); as value) {
          <hh-basics-form
            class="stacked"
            submitKey="welcome.basics.submit"
            cancelKey="welcome.basics.skip"
            [value]="value"
            [showBloodType]="false"
            [pending]="pending()"
            (submitted)="save($event)"
            (cancelled)="next()"
          />
        }
      </hh-auth-frame>
    } @else {
      <hh-auth-frame
        [step]="'welcome.step' | transloco: { n: 2 }"
        [heading]="'welcome.next.heading' | transloco"
        [lead]="'welcome.next.lead' | transloco"
      >
        <div class="options">
          <a class="option" routerLink="/documents">
            <svg class="lead" lucideCamera aria-hidden="true"></svg>
            <span>
              <b>{{ 'welcome.next.upload' | transloco }}</b>
              <span class="muted small">{{
                'welcome.next.uploadText' | transloco
              }}</span>
            </span>
            <svg lucideChevronRight aria-hidden="true"></svg>
          </a>
          <a class="option" routerLink="/">
            <svg class="lead" lucideHouse aria-hidden="true"></svg>
            <span>
              <b>{{ 'welcome.next.look' | transloco }}</b>
              <span class="muted small">{{
                'welcome.next.lookText' | transloco
              }}</span>
            </span>
            <svg lucideChevronRight aria-hidden="true"></svg>
          </a>
        </div>
      </hh-auth-frame>
    }
  `,
  styles: `
    .options {
      display: grid;
      gap: 10px;
    }
    .option {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 14px;
      min-height: 64px;
      padding: 14px;
      border: 1px solid var(--hh-line-control);
      border-radius: var(--hh-radius-md);
      color: inherit;
      text-decoration: none;
    }
    .option:hover {
      background: var(--hh-surface-2);
    }
    .option > span {
      display: grid;
      gap: 2px;
    }
    .lead {
      color: var(--hh-accent);
    }
    .small {
      font-size: var(--hh-text-sm);
    }
  `,
})
export class WelcomePage implements OnInit {
  private readonly api = inject(ProfileApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly step = signal<1 | 2>(1);
  protected readonly pending = signal(false);
  protected readonly errorCode = signal<ClientErrorCode | null>(null);
  protected readonly errorMessageKey = errorMessageKey;
  /** Null until read: opened again later, it must not wipe saved data. */
  protected readonly basics = signal<ProfileBasics | null>(null);

  constructor() {
    this.focusHeading();
  }

  async ngOnInit(): Promise<void> {
    try {
      const { birthDate, sex, heightCm, bloodType } = await this.api.get();
      this.basics.set({ birthDate, sex, heightCm, bloodType });
    } catch {
      this.next(); // saving over unknown data could wipe it
    }
  }

  protected async save(basics: ProfileBasics): Promise<void> {
    this.pending.set(true);
    this.errorCode.set(null);
    try {
      await this.api.save(basics);
      this.next();
    } catch (error) {
      this.errorCode.set(toClientError(error).code);
    } finally {
      this.pending.set(false);
    }
  }

  protected next(): void {
    this.step.set(2);
    this.focusHeading();
  }

  private focusHeading(): void {
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>('h1')
          ?.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }
}
