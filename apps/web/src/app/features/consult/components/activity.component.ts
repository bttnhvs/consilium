import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import type { AnswerDto, ReviewChange } from '@consilium/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  LucideCheck,
  LucideChevronDown,
  LucideChevronUp,
  LucideClock,
  LucideRoute,
  LucideShieldCheck,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import { AgentsService } from '../../../core/agents/agents.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { HuNumberPipe } from '../../../shared/ui/format/hu-date.pipe';
import { SpecialistCapComponent } from '../../../shared/ui/specialist-cap/specialist-cap.component';
import {
  type ActivityRow,
  answerRows,
  type Asked,
  firstRows,
  sourceCount,
} from '../activity-view';

/** Who does what on a question: open while running, one line afterwards. */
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
    LucideRoute,
    LucideShieldCheck,
    LucideTriangleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity.component.html',
  styleUrl: './activity.component.css',
})
export class ActivityComponent {
  /** Null while the question is being answered. */
  readonly answer = input.required<AnswerDto | null>();
  readonly asked = input.required<Asked>();
  /** Null when the run is not followed live, e.g. after a reload. */
  readonly live = input<ActivityRow[] | null>(null);

  private readonly agents = inject(AgentsService);
  private readonly transloco = inject(TranslocoService);
  private readonly locale = inject(LanguageService).locale;

  protected readonly rows = computed(() => {
    this.locale();
    const answer = this.answer();
    const rows = answer
      ? answerRows(answer)
      : (this.live() ?? firstRows(this.asked()));
    return rows.map((row) => {
      const agent = this.agents.find(row.id);
      const steps = row.steps.map(({ tool, detail }) => ({
        tool,
        detail:
          tool === 'get_measurements'
            ? this.transloco.translate<string>(`measurements.kind.${detail}`)
            : detail,
      }));
      return {
        ...row,
        steps,
        name: agent?.name ?? '',
        color: agent?.color ?? null,
      };
    });
  });
  /** Names the router chose; empty until it has. */
  protected readonly team = computed(() =>
    this.rows()
      .filter(({ kind }) => kind === 'specialist')
      .map(({ name }) => name.toLowerCase())
      .join(', '),
  );
  protected readonly specialists = computed(
    () => this.rows().filter(({ kind }) => kind === 'specialist').length,
  );
  protected readonly steps = computed(() => this.answer()?.steps.length ?? 0);
  protected readonly sources = computed(() => {
    const answer = this.answer();
    return answer ? sourceCount(answer) : 0;
  });
  protected readonly seconds = computed(
    () => (this.answer()?.durationMs ?? 0) / 1000,
  );
  protected readonly changes = computed(() =>
    countChanges(this.answer()?.review ?? []),
  );
  protected readonly soloName = computed(
    () => this.agents.find(this.asked().specialistId)?.name ?? '',
  );
  /** Closes by itself when the answer arrives. */
  protected readonly open = linkedSignal(() => this.answer() === null);
}

/** "2 mondatot kivett, mert…": the same kind of change on one line. */
function countChanges(changes: ReviewChange[]) {
  const counts = new Map<string, number>();
  for (const { action, rule } of changes) {
    const key = `${action}.${rule}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].map(([key, count]) => ({ key, count }));
}
