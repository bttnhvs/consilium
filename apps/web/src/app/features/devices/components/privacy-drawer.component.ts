import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideX } from '@lucide/angular';

/**
 * What happens to the readings. Health Connect shows the same text from its
 * permission window: apps/web/shell/privacy-*.html, kept equal by a test.
 */
@Component({
  selector: 'hh-privacy-drawer',
  imports: [TranslocoPipe, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <h2 id="drawer-title">{{ 'devices.privacyPage.title' | transloco }}</h2>
      <button
        class="icon-btn"
        type="button"
        cdkFocusInitial
        [attr.aria-label]="'shell.close' | transloco"
        (click)="ref.close()"
      >
        <svg lucideX aria-hidden="true"></svg>
      </button>
    </header>
    <div class="body">
      <div class="panel panel-pad">
        @for (part of parts; track part) {
          <section>
            <h3>{{ 'devices.privacyPage.' + part + '.title' | transloco }}</h3>
            <p>{{ 'devices.privacyPage.' + part + '.text' | transloco }}</p>
          </section>
        }
      </div>
    </div>
  `,
  styleUrl: '../../../shared/ui/drawer/drawer.css',
  styles: `
    .panel {
      display: grid;
      gap: 14px;
    }
    h3 {
      font-size: var(--hh-text-md);
    }
    p {
      margin-top: 4px;
      color: var(--hh-ink-2);
    }
  `,
})
export class PrivacyDrawerComponent {
  protected readonly ref = inject(MatDialogRef);
  protected readonly parts = ['what', 'where', 'who', 'back'];
}
