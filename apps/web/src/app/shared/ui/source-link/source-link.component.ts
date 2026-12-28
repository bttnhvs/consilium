import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

/** Link to the page of the document a value or a statement comes from. */
@Component({
  selector: 'hh-source-link',
  imports: [RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      class="cite"
      [routerLink]="['/documents', documentId()]"
      [queryParams]="page() ? { page: page() } : {}"
    >
      <span class="t">{{ title() }}</span>
      @if (page(); as n) {
        <span class="pg">{{ 'sources.page' | transloco: { n } }}</span>
      }
    </a>
  `,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
    }
    .cite {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      max-width: 100%;
      min-height: 36px;
      padding: 0 10px;
      border: 1px solid var(--hh-line);
      border-left: 4px solid var(--hh-accent);
      border-radius: 4px var(--hh-radius-sm) var(--hh-radius-sm) 4px;
      background: var(--hh-surface);
      color: var(--hh-ink);
      font-size: var(--hh-text-sm);
      font-weight: var(--hh-weight-semibold);
      text-decoration: none;
    }
    .cite:hover {
      background: var(--hh-accent-soft);
    }
    .t {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pg {
      color: var(--hh-ink-3);
      font-weight: var(--hh-weight-regular);
      white-space: nowrap;
    }
    @container app (max-width: 899px) {
      .cite {
        flex-wrap: wrap;
        align-content: center;
        gap: 0 8px;
        min-height: 44px;
      }
    }
  `,
})
export class SourceLinkComponent {
  readonly documentId = input.required<string>();
  readonly title = input.required<string>();
  readonly page = input<number | null>(null);
}
