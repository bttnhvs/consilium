import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import type { DevicesDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideActivity,
  LucideChevronDown,
  LucideFootprints,
  LucideHeart,
  LucideMoon,
  LucidePlus,
  LucideRefreshCw,
  LucideScale,
  LucideShieldCheck,
  LucideUpload,
  LucideX,
} from '@lucide/angular';
import { AuthStore } from '../../core/auth/auth.store';
import { toClientError } from '../../core/api/api-error';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { WhenPipe } from '../../shared/ui/format/when.pipe';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { drawerLayout } from '../../shared/ui/drawer/drawer-layout';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { MeasurementDialogs } from '../measurements/measurement-dialogs.service';
import { MeasurementsApi } from '../measurements/measurements.api';
import { PhoneDeniedComponent } from './components/phone-denied.component';
import { PrivacyDrawerComponent } from './components/privacy-drawer.component';
import { PhoneSync } from './phone-sync.service';

/** The order of the permission rows in the design. */
const KINDS = [
  'blood_pressure',
  'pulse',
  'weight',
  'body_fat',
  'sleep',
  'steps',
] as const;

/** docs/ux/05-screens.md, Eszközök. */
@Component({
  selector: 'hh-devices-page',
  imports: [
    NgTemplateOutlet,
    TranslocoPipe,
    HuDatePipe,
    WhenPipe,
    ErrorStateComponent,
    PhoneDeniedComponent,
    SkeletonComponent,
    LucideActivity,
    LucideChevronDown,
    LucideFootprints,
    LucideHeart,
    LucideMoon,
    LucidePlus,
    LucideRefreshCw,
    LucideScale,
    LucideShieldCheck,
    LucideUpload,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './devices.page.html',
  styleUrl: './devices.page.css',
})
export class DevicesPage {
  private readonly api = inject(MeasurementsApi);
  private readonly dialogs = inject(MeasurementDialogs);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly window = inject(DOCUMENT).defaultView;

  protected readonly auth = inject(AuthStore);
  protected readonly phone = inject(PhoneSync);
  protected readonly kinds = KINDS;
  protected readonly connecting = signal(false);
  /** Asked for the permissions and got none. */
  protected readonly refused = signal(false);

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
        noPermission: this.phone.inApp && !this.phone.granted().includes(kind),
      };
    });
  });

  constructor() {
    if (this.phone.inApp) void this.phone.refresh();
    // Now, and again whenever a sync brought something.
    effect(() => {
      this.phone.finished();
      untracked(() => void this.load());
    });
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

  protected async connect(): Promise<void> {
    this.connecting.set(true);
    try {
      this.refused.set(!(await this.phone.connect()));
      if (!this.refused()) this.toasts.show('devices.phone.connectedNow');
    } catch {
      this.toasts.show('devices.phone.syncFailed');
      await this.phone.refresh();
    } finally {
      this.connecting.set(false);
    }
  }

  protected readonly someMissing = computed(() =>
    this.phoneRows().some(({ noPermission }) => noPermission),
  );

  /** For what was not allowed at first, or came with a newer version. */
  protected async allowMore(): Promise<void> {
    const before = this.phone.granted().length;
    await this.connect();
    // Android stops asking after two refusals; then only its settings help.
    if (this.phone.granted().length <= before) await this.phone.openSettings();
  }

  protected async sync(): Promise<void> {
    await this.phone.syncAndTell();
  }

  protected openPrivacy(): void {
    this.dialog.open(PrivacyDrawerComponent, {
      ariaLabelledBy: 'drawer-title',
      restoreFocus: true,
      ...drawerLayout(this.window),
    });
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
      await this.phone.refresh();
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
