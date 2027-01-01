import {
  ChangeDetectionStrategy,
  Component,
  inject,
  type OnInit,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCamera, LucideImage } from '@lucide/angular';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import {
  PhotoDrawerComponent,
  type PhotoDrawerData,
} from './photo-drawer.component';
import { PhotoNotesComponent } from './photo-notes.component';
import { PhotoSeriesListStore } from './photos.store';

/** docs/ux/05-screens.md, Fotónapló. */
@Component({
  selector: 'hh-photos-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    PhotoNotesComponent,
    LucideCamera,
  ],
  providers: [PhotoSeriesListStore, DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './photos.page.html',
  styleUrl: './photos.css',
})
export class PhotosPage implements OnInit {
  protected readonly store = inject(PhotoSeriesListStore);
  private readonly drawer = inject(DrawerService);

  protected readonly icon = LucideImage;
  protected readonly skeleton = [{ height: 260 }, { height: 90 }];

  ngOnInit(): void {
    void this.store.load('/photo-series');
  }

  protected add(): void {
    const data: PhotoDrawerData = {
      series: this.store.data()?.items ?? [],
      fixed: false,
      change: (action, doneKey) => this.store.change(action, doneKey),
    };
    this.drawer.open(PhotoDrawerComponent, data);
  }
}
