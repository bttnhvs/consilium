import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SymptomSeverity } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'hh-severity-tag',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    class="tag"
    [class.tag-neutral]="severity() === 'mild'"
    [class.tag-info]="severity() === 'moderate'"
    [class.tag-warn]="severity() === 'severe'"
    >{{ 'symptoms.severity.' + severity() | transloco }}</span
  >`,
})
export class SeverityTagComponent {
  readonly severity = input.required<SymptomSeverity>();
}
