import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { EmergencyExport } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideChevronLeft, LucideInfo } from '@lucide/angular';
import { DownloadService } from '../../shared/ui/format/download.service';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { inPhoneApp } from '../devices/health-connect';
import { EmergencyCardStore } from './emergency-card.store';

/** docs/ux/05-screens.md, Sürgősségi kártya. */
@Component({
  selector: 'hh-emergency-card-page',
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    ErrorStateComponent,
    SkeletonComponent,
    LucideChevronLeft,
    LucideInfo,
  ],
  providers: [EmergencyCardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './emergency-card.page.html',
  styleUrl: './emergency-card.page.css',
})
export class EmergencyCardPage implements OnInit {
  protected readonly store = inject(EmergencyCardStore);
  private readonly downloads = inject(DownloadService);
  /** The web view of the Android app cannot save a file. */
  protected readonly canDownload = !inPhoneApp();
  protected readonly skeleton = [{ height: 220 }, { height: 360 }];

  // Only in this page and in the request for the PDF; never saved.
  protected readonly name = signal('');
  protected readonly contactName = signal('');
  protected readonly contactPhone = signal('');
  protected readonly contact = computed(() =>
    [this.contactName().trim(), this.contactPhone().trim()]
      .filter(Boolean)
      .join(', '),
  );

  ngOnInit(): void {
    void this.store.load('/emergency-card');
  }

  protected async download(): Promise<void> {
    const own: EmergencyExport = {
      name: this.name().trim(),
      contactName: this.contactName().trim(),
      contactPhone: this.contactPhone().trim(),
    };
    await this.store.change(async (api) => {
      const pdf = await api.postForFile('/export/emergency-card', own);
      this.downloads.save(pdf, 'consilium-emergency-card.pdf');
    }, 'emergency.downloaded');
  }
}
