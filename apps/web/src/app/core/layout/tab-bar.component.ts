import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideDynamicIcon } from '@lucide/angular';
import type { NavItem } from './navigation';

/** Narrow-container navigation: five tabs, 64 px, consult in the middle. */
@Component({
  selector: 'hh-tab-bar',
  imports: [RouterLink, RouterLinkActive, TranslocoPipe, LucideDynamicIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav [attr.aria-label]="'shell.primaryNav' | transloco">
      @for (item of items(); track item.id) {
        <a
          [routerLink]="item.path"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: item.path === '/' }"
          [class.consult]="item.id === 'consult'"
        >
          <svg [lucideIcon]="item.icon" aria-hidden="true"></svg>
          {{ item.tabKey ?? item.labelKey | transloco }}
        </a>
      }
    </nav>
  `,
  styles: `
    nav {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      height: var(--hh-tabbar-height);
      background: var(--hh-surface);
      border-top: 1px solid var(--hh-line);
    }
    a {
      position: relative;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 2px;
      min-height: var(--hh-touch-target);
      color: var(--hh-ink-3);
      text-decoration: none;
      font-size: 12px;
      font-weight: var(--hh-weight-semibold);
    }
    a[aria-current='page'] {
      color: var(--hh-accent);
    }
    a[aria-current='page']::before {
      content: '';
      position: absolute;
      top: 0;
      left: 30%;
      right: 30%;
      height: 3px;
      border-radius: 0 0 3px 3px;
      background: var(--hh-accent);
    }
    a.consult svg {
      width: 22px;
      height: 22px;
    }
  `,
})
export class TabBarComponent {
  readonly items = input.required<readonly NavItem[]>();
}
