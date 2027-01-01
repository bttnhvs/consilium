import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideInfo, LucideShieldCheck } from '@lucide/angular';

/** The fixed notes of the photo diary: no assessment, and where photos go. */
@Component({
  selector: 'hh-photo-notes',
  imports: [TranslocoPipe, LucideInfo, LucideShieldCheck],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="notice">
      <svg lucideInfo aria-hidden="true"></svg>
      <div>
        <b>{{ 'photos.notice.title' | transloco }}</b>
        <p class="small">{{ 'photos.notice.text' | transloco }}</p>
      </div>
    </div>
    <p class="footnote">
      <svg lucideShieldCheck [size]="16" aria-hidden="true"></svg>
      <span>{{ 'photos.privacy' | transloco }}</span>
    </p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 16px;
    }
  `,
})
export class PhotoNotesComponent {}
