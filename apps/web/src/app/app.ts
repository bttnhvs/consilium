import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Injector,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'hh-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    // What Capacitor checks too; asked directly to keep it out of the first
    // bundle.
    if ('androidBridge' in globalThis) {
      void this.startPhone(inject(Injector));
    }
  }

  /** Loaded only inside the Android app; a browser never needs it. */
  private async startPhone(injector: Injector): Promise<void> {
    const [{ PhoneSync }, { PhoneBackButton }] = await Promise.all([
      import('./features/devices/phone-sync.service'),
      import('./features/devices/phone-back-button'),
    ]);
    injector.get(PhoneSync).start();
    injector.get(PhoneBackButton).start();
  }
}
