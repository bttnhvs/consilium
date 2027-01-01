import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import type { AnswerCitationDto, AnswerDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideChevronDown } from '@lucide/angular';
import { AgentsService } from '../../../core/agents/agents.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { SpecialistCapComponent } from '../../../shared/ui/specialist-cap/specialist-cap.component';
import { AnswerBodyComponent } from './answer-body.component';
import { VisitQuestionComponent } from './visit-question.component';

/** A checked answer, and in a consilium what each specialist said. */
@Component({
  selector: 'hh-answer',
  imports: [
    TranslocoPipe,
    SpecialistCapComponent,
    AnswerBodyComponent,
    VisitQuestionComponent,
    LucideChevronDown,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './answer.component.html',
  styleUrl: './answer.component.css',
})
export class AnswerComponent {
  readonly answer = input.required<AnswerDto>();
  readonly opened = output<AnswerCitationDto>();

  private readonly agents = inject(AgentsService);
  private readonly locale = inject(LanguageService).locale;

  protected readonly author = computed(
    () => this.agents.find(this.answer().agentId)?.name,
  );
  /** Whose words the summary rests on; empty when nothing was summed up. */
  protected readonly names = computed(() => {
    const answered = this.answer().parts.filter(({ body }) => body);
    if (answered.length < 2) return '';
    const names = answered.map(
      ({ agentId }) => this.agents.find(agentId)?.name.toLowerCase() ?? '',
    );
    const list = new Intl.ListFormat(this.locale()).format(names);
    return list.charAt(0).toUpperCase() + list.slice(1);
  });
  protected readonly sections = computed(() => {
    const { agentId, parts } = this.answer();
    const answered = parts.filter(({ body }) => body).length;
    return (
      parts
        // The only one who answered already has the whole answer above.
        .filter((part) => answered > 1 || part.agentId !== agentId)
        .map((part) => ({
          ...part,
          name: this.agents.find(part.agentId)?.name ?? '',
          sources: new Set(part.body?.findings.flatMap(({ refs }) => refs))
            .size,
        }))
    );
  });
}
