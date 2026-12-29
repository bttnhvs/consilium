import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AnswerBody, AnswerCitationDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideClock, LucideInfo, LucideUser } from '@lucide/angular';
import { AgentsService } from '../../../core/agents/agents.service';
import { findingViews } from '../answer-view';
import { CitationComponent } from './citation.component';

/** Lead, statements with their sources, and what is missing. */
@Component({
  selector: 'hh-answer-body',
  imports: [
    RouterLink,
    TranslocoPipe,
    CitationComponent,
    LucideClock,
    LucideInfo,
    LucideUser,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './answer-body.component.html',
  styleUrl: './answer-body.component.css',
})
export class AnswerBodyComponent {
  readonly body = input.required<AnswerBody>();
  readonly citations = input.required<AnswerCitationDto[]>();
  readonly opened = output<AnswerCitationDto>();

  private readonly agents = inject(AgentsService);
  protected readonly findings = computed(() =>
    findingViews(this.body(), this.citations()).map((finding) => ({
      ...finding,
      said: (finding.said ?? []).flatMap((id) => this.agents.find(id) ?? []),
    })),
  );
}
