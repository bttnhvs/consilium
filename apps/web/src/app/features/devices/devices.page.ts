import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import type { DevicesDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideActivity,
  LucideChevronDown,
  LucideHeart,
  LucidePlus,
  LucideScale,
  LucideShieldCheck,
  LucideUpload,
  LucideX,
} from '@lucide/angular';
import { toClientError } from '../../core/api/api-error';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { WhenPipe } from '../../shared/ui/format/when.pipe';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { MeasurementDialogs } from '../measurements/measurement-dialogs.service';
import { MeasurementsApi } from '../measurements/measurements.api';

/** The order of the permission rows in the design. */
const KINDS = ['blood_pressure', 'pulse', 'weight', 'body_fat'] as const;

/** docs/ux/05-screens.md, Eszközök. */
@Component({
  selector: 'hh-devices-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    WhenPipe,
    ErrorStateComponent,
    SkeletonComponent,
    LucideActivity,
    LucideChevronDown,
    LucideHeart,
    LucidePlus,
    LucideScale,
    LucideShieldCheck,
    LucideUpload,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './devices.page.html',
  styleUrl: './devices.page.css',
})
export class DevicesPage implements OnInit {
  private readonly api = inject(MeasurementsApi);
  private readonly dialogs = inject(MeasurementDialogs);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly skeleton = [{ height: 320 }, { height: 160 }];
  protected readonly devices = signal<DevicesDto | null>(null);
  protected readonly failed = signal(false);
  protected readonly phoneRows = computed(() => {
    const latest = this.devices()?.phone?.latest ?? [];
    return KINDS.map((kind) => {
      const last = latest.find((item) => item.kind === kind);
      return {
        kind,
        device: last?.device ?? null,
        measuredAt: last?.measuredAt ?? null,
      };
    });
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.failed.set(false);
    try {
      this.devices.set(await this.api.devices());
    } catch {
      this.devices.set(null);
      this.failed.set(true);
    }
  }

  protected async importFile(): Promise<void> {
    if (await this.dialogs.importFile()) await this.load();
  }

  protected async add(): Promise<void> {
    const kind = await this.dialogs.addReading('blood_pressure');
    if (kind) {
      void this.router.navigate(['/measurements'], { queryParams: { kind } });
    }
  }

  protected async removeImport({
    id,
    fileName,
    count,
  }: DevicesDto['imports'][number]): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'devices.file.deleteTitle',
      text: 'devices.file.deleteText',
      confirm: 'measurements.delete.confirm',
      params: { name: fileName, count: String(count) },
    });
    if (confirmed) {
      await this.change(
        () => this.api.removeImport(id),
        'devices.file.deleted',
      );
    }
  }

  protected async disconnect(id: string): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'devices.phone.disconnectTitle',
      text: 'devices.phone.disconnectText',
      confirm: 'devices.phone.disconnect',
    });
    if (confirmed) {
      await this.change(
        () => this.api.removeDevice(id),
        'devices.phone.disconnected',
      );
    }
  }

  private async change(
    action: () => Promise<unknown>,
    doneKey: string,
  ): Promise<void> {
    try {
      await action();
      this.toasts.show(doneKey);
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    }
    await this.load();
  }
}
