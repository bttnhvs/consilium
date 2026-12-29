import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AnswerCitationDto, AnswerDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideClock, LucideInfo, LucideUser } from '@lucide/angular';
import { SpecialistCapComponent } from '../../../shared/ui/specialist-cap/specialist-cap.component';
import { findingViews } from '../answer-view';
import { CitationComponent } from './citation.component';

/** A checked answer: every statement shows where it comes from. */
@Component({
  selector: 'hh-answer',
  imports: [
    RouterLink,
    TranslocoPipe,
    SpecialistCapComponent,
    CitationComponent,
    LucideClock,
    LucideInfo,
    LucideUser,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './answer.component.html',
  styleUrl: './answer.component.css',
})
export class AnswerComponent {
  readonly answer = input.required<AnswerDto>();
  readonly opened = output<AnswerCitationDto>();

  protected readonly findings = computed(() => findingViews(this.answer()));
}
