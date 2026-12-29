import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
} from '@angular/core';
import type { AnswerDto, AnswerStep } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideCheck,
  LucideChevronDown,
  LucideChevronUp,
  LucideClock,
  LucideShieldCheck,
} from '@lucide/angular';
import { HuNumberPipe } from '../../../shared/ui/format/hu-date.pipe';
import { SpecialistCapComponent } from '../../../shared/ui/specialist-cap/specialist-cap.component';

type Phase = 'wait' | 'work' | 'done';

/** What the agent looked at: open while it works, one line afterwards. */
@Component({
  selector: 'hh-activity',
  imports: [
    NgTemplateOutlet,
    TranslocoPipe,
    HuNumberPipe,
    SpecialistCapComponent,
    LucideCheck,
    LucideChevronDown,
    LucideChevronUp,
    LucideClock,
    LucideShieldCheck,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity.component.html',
  styleUrl: './activity.component.css',
})
export class ActivityComponent {
  /** Null while the question is being answered. */
  readonly answer = input.required<AnswerDto | null>();
  readonly liveSteps = input<AnswerStep[]>([]);
  readonly checking = input(false);

  protected readonly agentId = computed(() => this.answer()?.agentId ?? 'gp');
  protected readonly steps = computed(
    () => this.answer()?.steps ?? this.liveSteps(),
  );
  protected readonly quotes = computed(
    () =>
      new Set(this.answer()?.body.findings.flatMap(({ refs }) => refs)).size,
  );
  protected readonly seconds = computed(
    () => (this.answer()?.durationMs ?? 0) / 1000,
  );
  /** Closes by itself when the answer arrives. */
  protected readonly open = linkedSignal(() => this.answer() === null);
  protected readonly rows = computed<{ agent: Phase; check: Phase }>(() => {
    if (this.answer()) return { agent: 'done', check: 'done' };
    return this.checking()
      ? { agent: 'done', check: 'work' }
      : { agent: 'work', check: 'wait' };
  });
}
