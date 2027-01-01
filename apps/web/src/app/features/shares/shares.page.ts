import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnInit,
} from '@angular/core';
import type { ShareDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideChevronDown,
  LucideLink,
  LucidePlus,
  LucideShieldCheck,
} from '@lucide/angular';
import { SaveDirective } from '../../core/demo/save.directive';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ShareDrawerComponent } from './share-drawer.component';
import { SharesStore } from './shares.store';

/** docs/ux/05-screens.md, Megosztás. */
@Component({
  selector: 'hh-shares-page',
  imports: [
    SaveDirective,
    TranslocoPipe,
    HuDatePipe,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideChevronDown,
    LucidePlus,
    LucideShieldCheck,
  ],
  providers: [SharesStore, DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shares.page.html',
  styleUrl: './shares.page.css',
})
export class SharesPage implements OnInit {
  protected readonly store = inject(SharesStore);
  private readonly drawer = inject(DrawerService);
  private readonly confirm = inject(ConfirmDialogService);

  protected readonly icon = LucideLink;
  protected readonly skeleton = [{ height: 90 }, { height: 90 }];
  private readonly items = computed(() => this.store.data()?.items ?? []);
  protected readonly live = computed(() =>
    this.items().filter(({ state }) => state === 'live'),
  );
  protected readonly past = computed(() =>
    this.items().filter(({ state }) => state !== 'live'),
  );

  ngOnInit(): void {
    void this.store.load('/shares');
  }

  protected add(): void {
    this.drawer.open(ShareDrawerComponent, null);
  }

  protected titles({ documents }: ShareDto): string {
    return documents.map(({ title }) => title).join(', ');
  }

  protected async revoke({ id }: ShareDto): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'shares.revoke.title',
      text: 'shares.revoke.text',
      confirm: 'shares.revoke.confirm',
    });
    if (!confirmed) return;
    await this.store.change(
      (api) => api.delete(`/shares/${id}`),
      'shares.revoke.done',
    );
  }
}
