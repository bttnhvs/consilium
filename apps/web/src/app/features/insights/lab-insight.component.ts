import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { LabInsightDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideChevronRight, LucideTestTube } from '@lucide/angular';
import { HuDatePipe, HuNumberPipe } from '../../shared/ui/format/hu-date.pipe';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { InsightText } from './insight-text.service';
import { news, worthShowing } from './insight-view';

/** What a new lab report changed: one row per value. */
@Component({
  selector: 'hh-lab-insight',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    HuNumberPipe,
    SourceLinkComponent,
    LucideChevronRight,
    LucideTestTube,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lab-insight.component.html',
  styleUrl: './insight-card.css',
})
export class LabInsightComponent {
  readonly insight = input.required<LabInsightDto>();
  readonly hide = output();

  protected readonly text = inject(InsightText);
  protected readonly rows = computed(() =>
    this.insight().changes.map((change) => ({
      ...change,
      label: this.text.name(change),
      note: this.text.note(change),
      tag:
        change.flag === null || change.flag === 'normal' ? null : change.flag,
    })),
  );
  protected readonly first = computed(
    () => news(this.insight())[0] ?? this.insight().changes[0],
  );
  protected readonly worthShowing = computed(() =>
    worthShowing(this.insight()),
  );
}
