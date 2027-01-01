import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  type OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import {
  type DocumentListDto,
  MAX_DOCUMENTS_PER_SHARE,
  SHARE_LABEL_MAX,
  type ShareCreatedDto,
  shareDays,
  type ShareInput,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import { ApiClient } from '../../core/api/api-client';
import { DrawerFrameComponent } from '../../shared/ui/drawer/drawer-frame.component';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { SharesStore } from './shares.store';

/** Chooses what to share, then shows the link, which cannot be seen again. */
@Component({
  selector: 'hh-share-drawer',
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    DrawerFrameComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './share-drawer.component.html',
  styleUrls: ['../../shared/ui/forms/form.css', './share-drawer.component.css'],
})
export class ShareDrawerComponent implements OnInit {
  protected readonly store = inject(SharesStore);
  protected readonly ref = inject(MatDialogRef);
  private readonly api = inject(ApiClient);
  private readonly toasts = inject(ToastService);
  private readonly link = viewChild<ElementRef<HTMLInputElement>>('link');

  protected readonly days = shareDays;
  protected readonly labelMax = SHARE_LABEL_MAX;
  protected readonly max = MAX_DOCUMENTS_PER_SHARE;
  protected readonly skeleton = [{ height: 180 }];
  protected readonly documents = signal<DocumentListDto['items'] | null>(null);
  protected readonly failed = signal(false);
  protected readonly picked = signal<ReadonlySet<string>>(new Set());
  protected readonly missing = signal(false);
  protected readonly created = signal<{
    url: string;
    path: string;
    expiresAt: string;
  } | null>(null);

  protected day: ShareInput['days'] = 7;
  protected label = '';

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.failed.set(false);
    try {
      const { items } = await this.api.get<DocumentListDto>('/documents');
      this.documents.set(items);
    } catch {
      this.failed.set(true);
    }
  }

  protected toggle(id: string): void {
    this.missing.set(false);
    this.picked.update((before) => {
      const after = new Set(before);
      if (!after.delete(id)) after.add(id);
      return after;
    });
  }

  protected async submit(): Promise<void> {
    const documentIds = [...this.picked()];
    this.missing.set(documentIds.length === 0);
    if (documentIds.length === 0) return;
    const input: ShareInput = {
      documentIds,
      days: this.day,
      label: this.label.trim() || null,
    };
    await this.store.change(async (api) => {
      const { token, expiresAt } = await api.post<ShareCreatedDto>(
        '/shares',
        input,
      );
      const path = `/s/${token}`;
      this.created.set({ url: location.origin + path, path, expiresAt });
    }, null);
  }

  protected async copy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.toasts.show('shares.created.copied');
    } catch {
      // No permission: the text is selected, so it can be copied by hand.
      this.link()?.nativeElement.select();
      this.toasts.show('shares.created.copyByHand');
    }
  }
}
