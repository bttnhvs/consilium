import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { AgentsService } from '../../../core/agents/agents.service';

/** Avatar of a specialist in the shape of a tube cap. Decorative. */
@Component({
  selector: 'hh-specialist-cap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[class.lg]': 'large()',
    '[style.--c]': 'agent()?.color',
  },
  template: `{{ agent()?.short }}`,
  styles: `
    :host {
      --c: var(--hh-sp-gp);
      position: relative;
      display: inline-grid;
      place-items: center;
      flex: none;
      width: 34px;
      height: 38px;
      padding-top: 6px;
      border-radius: 6px 6px 10px 10px;
      background: color-mix(in srgb, var(--c) 14%, var(--hh-surface));
      color: var(--c);
      font-size: 12px;
      font-weight: var(--hh-weight-bold);
      letter-spacing: 0.02em;
      overflow: hidden;
    }
    :host::before {
      content: '';
      position: absolute;
      inset: 0 0 auto 0;
      height: 8px;
      background: var(--c);
    }
    :host(.lg) {
      width: 44px;
      height: 50px;
      padding-top: 8px;
      font-size: 14px;
    }
    :host(.lg)::before {
      height: 11px;
    }
  `,
})
export class SpecialistCapComponent {
  readonly agentId = input.required<string>();
  readonly large = input(false);

  private readonly agents = inject(AgentsService);
  protected readonly agent = computed(() => this.agents.find(this.agentId()));

  constructor() {
    void this.agents.load();
  }
}
