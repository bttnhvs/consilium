import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideDynamicIcon,
  LucideLogOut,
  LucideTestTube,
} from '@lucide/angular';
import type { NavItem } from './navigation';
import { userInitials } from './user-initials';

/** Wide-container navigation (>= 900 px). */
@Component({
  selector: 'hh-sidebar',
  imports: [
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    LucideDynamicIcon,
    LucideLogOut,
    LucideTestTube,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="brand">
      <span class="brand-mark" aria-hidden="true">
        <svg lucideTestTube [size]="16"></svg>
      </span>
      {{ 'app.name' | transloco }}
    </div>

    <nav class="group" [attr.aria-label]="'shell.primaryNav' | transloco">
      @for (item of primary(); track item.id) {
        <a
          class="nav-link"
          [routerLink]="item.path"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: item.path === '/' }"
        >
          <svg [lucideIcon]="item.icon" aria-hidden="true"></svg>
          {{ item.labelKey | transloco }}
        </a>
      }
    </nav>

    <p class="nav-label" id="sidebar-more">{{ 'shell.moreNav' | transloco }}</p>
    <nav class="group" aria-labelledby="sidebar-more">
      @for (item of secondary(); track item.id) {
        <a
          class="nav-link"
          [routerLink]="item.path"
          routerLinkActive
          ariaCurrentWhenActive="page"
        >
          <svg [lucideIcon]="item.icon" aria-hidden="true"></svg>
          {{ item.labelKey | transloco }}
        </a>
      }
    </nav>

    <div class="foot">
      <span class="avatar" aria-hidden="true">{{ initials() }}</span>
      <span class="who">
        <span class="sr-only">{{ 'shell.signedInAs' | transloco }}</span>
        <b>{{ name() }}</b>
      </span>
      <button
        class="icon-btn"
        type="button"
        [attr.aria-label]="'auth.logout' | transloco"
        (click)="logout.emit()"
      >
        <svg lucideLogOut aria-hidden="true"></svg>
      </button>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 16px 12px;
      background: var(--hh-surface);
      border-right: 1px solid var(--hh-line);
      overflow-y: auto;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 10px 18px;
      font-weight: var(--hh-weight-bold);
      font-size: var(--hh-text-md);
    }
    .brand-mark {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: var(--hh-accent);
      display: grid;
      place-items: center;
      color: var(--hh-accent-ink);
    }
    .group {
      display: grid;
      gap: 2px;
    }
    .nav-label {
      font-size: var(--hh-text-xs);
      color: var(--hh-ink-3);
      padding: 16px 12px 6px;
      font-weight: var(--hh-weight-semibold);
    }
    .nav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 42px;
      padding: 0 12px;
      border-radius: var(--hh-radius-md);
      color: var(--hh-ink-2);
      text-decoration: none;
      font-weight: var(--hh-weight-semibold);
    }
    .nav-link:hover {
      background: var(--hh-surface-2);
      color: var(--hh-ink);
    }
    .nav-link[aria-current='page'] {
      background: var(--hh-accent-soft);
      color: var(--hh-accent-strong);
    }
    .foot {
      margin-top: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 0 0 12px;
      border-top: 1px solid var(--hh-line);
    }
    .avatar {
      width: 34px;
      height: 34px;
      flex: none;
      border-radius: 50%;
      background: var(--hh-surface-2);
      display: grid;
      place-items: center;
      font-weight: var(--hh-weight-bold);
      font-size: var(--hh-text-sm);
      color: var(--hh-ink-2);
    }
    .who {
      flex: 1;
      min-width: 0;
      font-size: var(--hh-text-sm);
    }
    .who b {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `,
})
export class SidebarComponent {
  readonly primary = input.required<readonly NavItem[]>();
  readonly secondary = input.required<readonly NavItem[]>();
  /** The e-mail address, or what stands for it in the demo. */
  readonly name = input<string | null>(null);
  readonly logout = output();

  protected readonly initials = computed(() => userInitials(this.name()));
}
