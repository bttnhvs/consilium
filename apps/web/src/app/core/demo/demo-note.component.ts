import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideInfo } from '@lucide/angular';

/** docs/ux/05-screens.md, Demo: in the place of a button that saves. */
@Component({
  selector: 'hh-demo-note',
  imports: [TranslocoPipe, LucideInfo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>
      <svg lucideInfo [size]="16" aria-hidden="true"></svg>
      <span>{{ textKey() | transloco }}</span>
    </p>
  `,
  styles: `
    :host {
      display: block;
    }
    p {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 10px 12px;
      border-radius: var(--hh-radius-md);
      background: var(--hh-surface-2);
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
    }
    svg {
      flex: none;
      margin-top: 2px;
    }
  `,
})
export class DemoNoteComponent {
  readonly textKey = input('demo.note');
}
