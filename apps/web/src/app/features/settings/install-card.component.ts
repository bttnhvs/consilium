import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideShieldCheck } from '@lucide/angular';
import { InstallService } from '../../core/install/install.service';
import { ToastService } from '../../shared/ui/toast/toast.service';

/** docs/ux/05-screens.md, Beállítások: installing the web app. */
@Component({
  selector: 'hh-install-card',
  imports: [TranslocoPipe, LucideShieldCheck],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './install-card.component.html',
  styleUrl: './install-card.component.css',
})
export class InstallCardComponent {
  private readonly installer = inject(InstallService);
  protected readonly way = this.installer.way;
  private readonly toasts = inject(ToastService);

  protected async install(): Promise<void> {
    if (await this.installer.install()) {
      this.toasts.show('settings.install.done');
    }
  }
}
