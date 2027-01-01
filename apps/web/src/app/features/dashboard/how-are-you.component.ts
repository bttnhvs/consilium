import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucidePencil } from '@lucide/angular';

/** One tap from the overview to the symptom diary. */
@Component({
  selector: 'hh-how-are-you',
  imports: [RouterLink, TranslocoPipe, LucidePencil],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel panel-pad" aria-labelledby="how-title">
      <h2 class="section-title" id="how-title">
        {{ 'dashboard.symptoms.title' | transloco }}
      </h2>
      <p class="small muted">{{ 'dashboard.symptoms.text' | transloco }}</p>
      <a class="btn btn-secondary" routerLink="/symptoms">
        <svg lucidePencil aria-hidden="true"></svg>
        {{ 'dashboard.symptoms.action' | transloco }}
      </a>
    </section>
  `,
  styles: `
    p {
      margin: 6px 0 12px;
    }
  `,
})
export class HowAreYouComponent {}
