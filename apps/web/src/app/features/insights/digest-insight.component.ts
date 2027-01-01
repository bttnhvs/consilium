import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type DigestInsightDto, KIND_METRIC } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideActivity } from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { mainText } from '../measurements/measurement-view';

/** "A múlt heted": averages next to the week before. */
@Component({
  selector: 'hh-digest-insight',
  imports: [RouterLink, TranslocoPipe, HuDatePipe, LucideActivity],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="panel panel-pad card"
      [attr.aria-labelledby]="'insight-' + insight().id"
    >
      <div class="head">
        <span class="ico-wrap"
          ><svg lucideActivity aria-hidden="true"></svg
        ></span>
        <div>
          <h2 [id]="'insight-' + insight().id">
            {{ 'insights.digest.title' | transloco }}
          </h2>
          <p class="meta">
            <span
              >{{ insight().from | huDate }} – {{ insight().to | huDate }}</span
            >
            @if (insight().status === 'new') {
              <span class="tag tag-info">{{ 'insights.new' | transloco }}</span>
            }
          </p>
        </div>
      </div>
      <dl class="digest">
        @for (row of rows(); track row.kind) {
          <div>
            <dt>{{ 'insights.digest.' + row.kind | transloco }}</dt>
            <dd>
              <b>{{ row.value }} {{ row.unitKey | transloco }}</b>
              <span class="small muted">
                @if (row.before) {
                  {{
                    'insights.digest.before' | transloco: { value: row.before }
                  }}
                } @else {
                  {{ 'insights.digest.noBefore' | transloco }}
                }
              </span>
            </dd>
          </div>
        }
        @if (pressure(); as row) {
          <div>
            <dt>{{ 'insights.digest.veryHigh' | transloco }}</dt>
            <dd>
              <b>
                @if (row.veryHigh) {
                  {{
                    'insights.digest.veryHighCount'
                      | transloco: { count: row.veryHigh }
                  }}
                } @else {
                  {{ 'insights.digest.noVeryHigh' | transloco }}
                }
              </b>
              <span class="small muted">{{
                'insights.digest.ofCount' | transloco: { count: row.count }
              }}</span>
            </dd>
          </div>
        }
        @if (insight().due.length) {
          <div>
            <dt>{{ 'insights.digest.due' | transloco }}</dt>
            @for (item of insight().due; track $index) {
              <dd>
                <b>{{ item.title }}</b>
                <span class="small muted">{{ item.dueOn | huDate }}</span>
              </dd>
            }
          </div>
        }
      </dl>
      @if (pressure()?.veryHigh) {
        <p class="small">{{ 'insights.showDoctor' | transloco }}</p>
      }
      <div class="buttons">
        <a class="btn btn-secondary btn-sm" routerLink="/measurements">{{
          'insights.digest.openMeasurements' | transloco
        }}</a>
        <button
          class="btn btn-quiet btn-sm"
          type="button"
          (click)="hide.emit()"
        >
          {{ 'insights.hide' | transloco }}
        </button>
      </div>
    </article>
  `,
  styleUrl: './insight-card.css',
})
export class DigestInsightComponent {
  readonly insight = input.required<DigestInsightDto>();
  readonly hide = output();

  private readonly locale = inject(LanguageService).locale;
  protected readonly pressure = computed(() =>
    this.insight().readings.find(({ kind }) => kind === 'blood_pressure'),
  );
  protected readonly rows = computed(() =>
    this.insight().readings.map(({ kind, average, before }) => ({
      kind,
      value: mainText(kind, average, this.locale()),
      before: before && mainText(kind, before, this.locale()),
      unitKey: `measurements.unit.${KIND_METRIC[kind]}`,
    })),
  );
}
