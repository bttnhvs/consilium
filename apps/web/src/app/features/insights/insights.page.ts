import {
  ChangeDetectionStrategy,
  Component,
  inject,
  type OnInit,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCheck, LucideChevronDown, LucideInfo } from '@lucide/angular';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { DigestInsightComponent } from './digest-insight.component';
import { InsightText } from './insight-text.service';
import { InsightsStore } from './insights.store';
import { LabInsightComponent } from './lab-insight.component';

/** docs/ux/05-screens.md, Észrevételek: what changed, calculated by code. */
@Component({
  selector: 'hh-insights-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    DigestInsightComponent,
    LabInsightComponent,
    LucideChevronDown,
    LucideInfo,
  ],
  providers: [InsightsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './insights.page.html',
  styles: `
    .list {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      max-width: 760px;
    }
  `,
})
export class InsightsPage implements OnInit {
  protected readonly store = inject(InsightsStore);
  protected readonly text = inject(InsightText);
  protected readonly icon = LucideCheck;
  protected readonly skeleton = [{ height: 260 }, { height: 200 }];

  async ngOnInit(): Promise<void> {
    await this.store.load();
    await this.store.markSeen();
  }
}
