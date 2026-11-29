import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  MAT_BOTTOM_SHEET_DATA,
  MatBottomSheetRef,
} from '@angular/material/bottom-sheet';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideDynamicIcon, LucideLogOut, LucideX } from '@lucide/angular';
import type { NavItem } from './navigation';

export interface MoreSheetData {
  items: readonly NavItem[];
}

export type MoreSheetResult = 'logout' | undefined;

/**
 * Mobile "More" menu as a bottom sheet. Material supplies the focus trap,
 * Esc / scrim / back-button close and focus return.
 */
@Component({
  selector: 'hh-more-sheet',
  imports: [
    RouterLink,
    TranslocoPipe,
    LucideDynamicIcon,
    LucideLogOut,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h2 id="more-sheet-title">{{ 'shell.moreNav' | transloco }}</h2>
      <button
        class="icon-btn"
        type="button"
        [attr.aria-label]="'shell.close' | transloco"
        (click)="close()"
      >
        <svg lucideX aria-hidden="true"></svg>
      </button>
    </div>
    <nav class="menu" aria-labelledby="more-sheet-title">
      @for (item of data.items; track item.id) {
        <a class="row" [routerLink]="item.path" (click)="close()">
          <svg [lucideIcon]="item.icon" aria-hidden="true"></svg>
          {{ item.labelKey | transloco }}
        </a>
      }
      <button class="row" type="button" (click)="close('logout')">
        <svg lucideLogOut aria-hidden="true"></svg>
        {{ 'auth.logout' | transloco }}
      </button>
    </nav>
  `,
  styles: `
    :host {
      display: block;
      color: var(--hh-ink);
    }
    .head {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 4px 0 8px 10px;
      border-bottom: 1px solid var(--hh-line);
    }
    .head h2 {
      flex: 1;
      font-size: var(--hh-text-md);
    }
    .menu {
      display: grid;
      padding: 8px 0;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: var(--hh-touch-target);
      padding: 0 10px;
      border: 0;
      border-radius: var(--hh-radius-md);
      background: transparent;
      color: var(--hh-ink-2);
      font-weight: var(--hh-weight-semibold);
      text-decoration: none;
      text-align: left;
    }
    .row:hover {
      background: var(--hh-surface-2);
      color: var(--hh-ink);
    }
  `,
})
export class MoreSheetComponent {
  protected readonly data = inject<MoreSheetData>(MAT_BOTTOM_SHEET_DATA);
  private readonly ref =
    inject<MatBottomSheetRef<MoreSheetComponent, MoreSheetResult>>(
      MatBottomSheetRef,
    );

  protected close(result?: MoreSheetResult): void {
    this.ref.dismiss(result);
  }
}
