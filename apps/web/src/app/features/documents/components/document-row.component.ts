import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DocumentListItemDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideChevronRight,
  LucideRefreshCw,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import { HuDatePipe } from '../../../shared/ui/format/hu-date.pipe';
import {
  rowProgress,
  specialtyColor,
} from '../../../core/documents/document-labels';

/**
 * hh-document-row (docs/ux/04-components.md): ready, processing (step,
 * progress, aria-live), failed (reason, "Újra"), needs-check tag.
 */
@Component({
  selector: 'hh-document-row',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    LucideChevronRight,
    LucideRefreshCw,
    LucideTriangleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './document-row.component.html',
  styleUrl: './document-row.component.css',
})
export class DocumentRowComponent {
  readonly doc = input.required<DocumentListItemDto>();
  readonly retry = output<string>();

  protected readonly color = computed(() =>
    this.doc().status === 'failed'
      ? 'var(--hh-critical)'
      : specialtyColor(this.doc().specialty),
  );
  protected readonly processing = computed(
    () =>
      this.doc().status === 'uploaded' || this.doc().status === 'processing',
  );
  protected readonly progress = computed(() => rowProgress(this.doc()));
  protected readonly typeKey = computed(
    () => `documents.type.${this.doc().docType ?? 'unknown'}`,
  );
  protected readonly failureKey = computed(
    () => `documents.failure.${this.doc().failureCode ?? 'internal_error'}`,
  );
}
