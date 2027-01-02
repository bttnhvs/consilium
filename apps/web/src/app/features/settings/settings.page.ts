import {
  ChangeDetectionStrategy,
  Component,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type Locale, locales } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCheck, LucideShieldCheck } from '@lucide/angular';
import { ApiClient } from '../../core/api/api-client';
import { toClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { DemoNoteComponent } from '../../core/demo/demo-note.component';
import { LanguageService } from '../../core/i18n/language.service';
import { ThemeService } from '../../core/theme/theme.service';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { HuDatePipe, HuNumberPipe } from '../../shared/ui/format/hu-date.pipe';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { DownloadService } from '../../shared/ui/format/download.service';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { inPhoneApp } from '../devices/health-connect';
import { ConsentService } from '../documents/consent.service';
import { DeleteAccountComponent } from './delete-account.component';
import { InstallCardComponent } from './install-card.component';
import { SettingsStore } from './settings.store';

/** docs/ux/05-screens.md, Beállítások. */
@Component({
  selector: 'hh-settings-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    DemoNoteComponent,
    InstallCardComponent,
    HuDatePipe,
    HuNumberPipe,
    ErrorStateComponent,
    SkeletonComponent,
    LucideCheck,
    LucideShieldCheck,
  ],
  providers: [SettingsStore, DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.css', '../measurements/segmented.css'],
})
export class SettingsPage implements OnInit {
  protected readonly store = inject(SettingsStore);
  protected readonly auth = inject(AuthStore);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly consent = inject(ConsentService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly api = inject(ApiClient);
  private readonly downloads = inject(DownloadService);
  private readonly drawer = inject(DrawerService);

  protected readonly locales = locales;
  protected readonly themes = ['system', 'light', 'dark'] as const;
  protected readonly skeleton = [{ height: 180 }];
  protected readonly busy = signal(false);
  protected readonly exporting = signal(false);
  /** The web view of the Android app cannot save a file. */
  protected readonly canDownload = !inPhoneApp();

  ngOnInit(): void {
    void this.store.load('/usage');
  }

  protected setLocale(locale: Locale): Promise<void> {
    return this.run(() => this.auth.setLocale(locale));
  }

  protected async withdraw(): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'settings.consent.ask.title',
      text: 'settings.consent.ask.text',
      confirm: 'settings.consent.withdraw',
    });
    if (!confirmed) return;
    await this.run(async () => {
      await this.auth.setAiConsent({ granted: false });
      this.toasts.show('settings.consent.withdrawn');
    });
  }

  protected async download(): Promise<void> {
    this.exporting.set(true);
    await this.run(async () => {
      const file = await this.api.postForFile('/export/all', {});
      this.downloads.save(file, 'consilium.zip');
      this.toasts.show('settings.export.done');
    });
    this.exporting.set(false);
  }

  protected askDelete(): void {
    this.drawer.open(DeleteAccountComponent, null);
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    } finally {
      this.busy.set(false);
    }
  }
}
