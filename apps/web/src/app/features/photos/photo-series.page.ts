import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  type OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { PhotoDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCamera, LucideChevronLeft, LucideX } from '@lucide/angular';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { comparedPair } from './compare';
import {
  PhotoDrawerComponent,
  type PhotoDrawerData,
} from './photo-drawer.component';
import { PhotoNotesComponent } from './photo-notes.component';
import { PhotoSeriesStore } from './photos.store';

/** Picture links work for five minutes; a fresh one is not asked again. */
const LINK_LIFE_MS = 4 * 60_000;

/** docs/ux/05-screens.md, Fotónapló: one series. */
@Component({
  selector: 'hh-photo-series-page',
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    ErrorStateComponent,
    SkeletonComponent,
    PhotoNotesComponent,
    LucideCamera,
    LucideChevronLeft,
    LucideX,
  ],
  providers: [PhotoSeriesStore, DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './photo-series.page.html',
  styleUrl: './photos.css',
})
export class PhotoSeriesPage implements OnInit {
  /** From the route. */
  readonly id = input.required<string>();

  protected readonly store = inject(PhotoSeriesStore);
  private readonly drawer = inject(DrawerService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private loadedAt = 0;

  protected readonly skeleton = [{ height: 44 }, { height: 360 }];
  protected readonly left = signal<string | null>(null);
  protected readonly right = signal<string | null>(null);
  protected readonly cut = signal(50);

  private readonly photos = computed(() => this.store.data()?.photos ?? []);
  protected readonly latestFirst = computed(() => [...this.photos()].reverse());
  protected readonly pair = computed(() =>
    comparedPair(this.photos(), this.left(), this.right()),
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loadedAt = Date.now();
    void this.store.load(`/photo-series/${this.id()}`);
  }

  /** A picture did not load: its link may have run out while reading. */
  protected renewLinks(): void {
    if (Date.now() - this.loadedAt > LINK_LIFE_MS) this.load();
  }

  protected add(): void {
    const series = this.store.data();
    if (!series) return;
    const data: PhotoDrawerData = {
      series: [series],
      fixed: true,
      change: (action, doneKey) => this.store.change(action, doneKey),
    };
    this.drawer.open(PhotoDrawerComponent, data);
  }

  protected async remove({ id }: PhotoDto): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'photos.confirmDelete.title',
      text: 'photos.confirmDelete.text',
      confirm: 'photos.confirmDelete.confirm',
    });
    if (!confirmed) return;
    const last = this.photos().length === 1;
    await this.store.change(async (api) => {
      await api.delete(`/photos/${id}`);
      // The series is gone with its last photo.
      if (last) await this.router.navigate(['/photos'], { replaceUrl: true });
    }, 'photos.deleted');
  }
}
