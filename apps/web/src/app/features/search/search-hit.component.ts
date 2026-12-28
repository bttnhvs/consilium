import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { SearchHitDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideChevronRight, LucideFileText } from '@lucide/angular';
import { specialtyColor } from '../../core/documents/document-labels';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';

/** hh-search-hit (docs/ux/05-screens.md, screen 8): one document, one link. */
@Component({
  selector: 'hh-search-hit',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    LucideChevronRight,
    LucideFileText,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      class="hit-row"
      [routerLink]="['/documents', hit().documentId]"
      [queryParams]="{ page: hit().page }"
    >
      <span class="doc-thumb" aria-hidden="true">
        <span class="stripe" [style.background]="color()"></span>
      </span>
      <span class="hit-main">
        <span class="hit-title">{{ hit().title }}</span>
        <span class="hit-meta">
          <span>{{ typeKey() | transloco }}</span>
          @if (hit().documentDate; as date) {
            <span>{{ date | huDate }}</span>
          }
          @if (hit().institution; as institution) {
            <span>{{ institution }}</span>
          }
        </span>
        <span class="hit-snippet">
          @for (part of hit().snippet; track $index) {
            @if (part.match) {
              <mark [textContent]="part.text"></mark>
            } @else {
              <span [textContent]="part.text"></span>
            }
          }
        </span>
        <span class="hit-foot">
          <span class="hit-page">
            <svg lucideFileText [size]="16" aria-hidden="true"></svg>
            {{ 'search.page' | transloco: { n: hit().page } }}
          </span>
          @if (hit().matchedBy === 'meaning') {
            <span class="tag tag-info">{{
              'search.byMeaning' | transloco
            }}</span>
          }
          @if (hit().moreMatches; as count) {
            <span>{{ 'search.more' | transloco: { count } }}</span>
          }
        </span>
      </span>
      <svg class="hit-side" lucideChevronRight aria-hidden="true"></svg>
    </a>
  `,
  styles: `
    :host {
      display: block;
    }
    .hit-row {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 4px 14px;
      align-items: start;
      padding: 14px;
      color: inherit;
      text-decoration: none;
    }
    .hit-row:hover {
      background: var(--hh-surface-2);
    }
    .hit-main {
      display: grid;
      gap: 4px;
      min-width: 0;
    }
    .hit-title {
      font-weight: var(--hh-weight-semibold);
      overflow-wrap: anywhere;
    }
    .hit-meta,
    .hit-foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 12px;
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
    }
    .hit-snippet {
      color: var(--hh-ink-2);
      overflow-wrap: anywhere;
    }
    mark {
      background: var(--hh-accent-soft);
      color: var(--hh-ink);
      font-weight: var(--hh-weight-semibold);
      border-radius: 2px;
      padding: 0 1px;
    }
    .hit-page {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--hh-ink-2);
      font-weight: var(--hh-weight-semibold);
    }
    .hit-side {
      align-self: center;
      color: var(--hh-ink-3);
    }
  `,
})
export class SearchHitComponent {
  readonly hit = input.required<SearchHitDto>();

  protected readonly color = computed(() =>
    specialtyColor(this.hit().specialty),
  );
  protected readonly typeKey = computed(
    () => `documents.type.${this.hit().docType ?? 'unknown'}`,
  );
}
