import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  model,
} from '@angular/core';
import { type ConsultMode, consultModes } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { AgentsService } from '../../../core/agents/agents.service';
import { SpecialistCapComponent } from '../../../shared/ui/specialist-cap/specialist-cap.component';
import type { Asked } from '../activity-view';

/** Before the first question: the whole team, or one specialist. */
@Component({
  selector: 'hh-who-answers',
  imports: [TranslocoPipe, SpecialistCapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="segments"
      role="group"
      [attr.aria-label]="'consult.who.label' | transloco"
    >
      @for (mode of modes; track mode) {
        <button
          type="button"
          [attr.aria-pressed]="asked().mode === mode"
          (click)="setMode(mode)"
        >
          {{ 'consult.who.' + mode | transloco }}
        </button>
      }
    </div>
    @if (asked().mode === 'single') {
      <div
        class="team"
        role="group"
        [attr.aria-label]="'consult.who.choose' | transloco"
      >
        @for (agent of agents.list(); track agent.id) {
          <button
            type="button"
            [style.--c]="agent.color"
            [attr.aria-pressed]="asked().specialistId === agent.id"
            (click)="asked.set({ mode: 'single', specialistId: agent.id })"
          >
            <hh-specialist-cap [agentId]="agent.id" />
            <span>{{ agent.name }}</span>
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }
    .segments {
      display: inline-flex;
      justify-self: start;
      gap: 2px;
      padding: 3px;
      border-radius: var(--hh-radius-md);
      background: var(--hh-surface-2);
    }
    .segments button {
      min-height: var(--hh-touch-target);
      padding: 0 14px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
      font-weight: var(--hh-weight-semibold);
    }
    .segments button[aria-pressed='true'] {
      background: var(--hh-surface);
      color: var(--hh-ink);
      box-shadow: 0 0 0 1px var(--hh-line);
    }
    .team {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .team button {
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 4px;
      padding: 8px 2px;
      border: 1px solid transparent;
      border-radius: var(--hh-radius-md);
      background: transparent;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-xs);
      line-height: 1.2;
      text-align: center;
      overflow-wrap: anywhere;
    }
    .team button:hover {
      background: var(--hh-surface-2);
    }
    .team button[aria-pressed='true'] {
      border-color: var(--c);
      background: color-mix(in srgb, var(--c) 8%, var(--hh-surface));
      color: var(--hh-ink);
    }
    @container app (min-width: 600px) {
      .team {
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }
    }
  `,
})
export class WhoAnswersComponent {
  readonly asked = model.required<Asked>();

  protected readonly agents = inject(AgentsService);
  protected readonly modes = consultModes;
  private readonly first = computed(() => this.agents.list()[0]?.id ?? 'gp');

  protected setMode(mode: ConsultMode): void {
    if (mode === this.asked().mode) return;
    this.asked.set({
      mode,
      specialistId: mode === 'single' ? this.first() : null,
    });
  }
}
