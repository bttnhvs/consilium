import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideX } from '@lucide/angular';

/**
 * Title, close button and a scrolling body around the form of a drawer.
 * An element marked `drawerFoot` stays in view below the body.
 */
@Component({
  selector: 'hh-drawer-frame',
  imports: [TranslocoPipe, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <h2 id="drawer-title">{{ heading() }}</h2>
      <button
        class="icon-btn"
        type="button"
        [attr.aria-label]="'shell.close' | transloco"
        (click)="ref.close()"
      >
        <svg lucideX aria-hidden="true"></svg>
      </button>
    </header>
    <div class="body"><ng-content /></div>
    <ng-content select="[drawerFoot]" />
  `,
  styleUrl: './drawer.css',
})
export class DrawerFrameComponent {
  readonly heading = input.required<string>();
  protected readonly ref = inject(MatDialogRef);
}
