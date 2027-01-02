import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, isDevMode, signal } from '@angular/core';

/** Chromium's offer to install; not in the DOM types, as no standard has it. */
interface InstallOffer extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * How this browser can install the app: with our button, by the Share menu
 * of an iPhone, from its own menu, not at all, or it is installed already.
 */
export type InstallWay = 'button' | 'iphone' | 'menu' | 'other' | 'installed';

@Injectable({ providedIn: 'root' })
export class InstallService {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly offer = signal<InstallOffer | null>(null);
  private readonly installed = signal(this.runsInstalled());

  readonly way = computed<InstallWay>(() => {
    if (this.installed()) return 'installed';
    if (this.offer()) return 'button';
    if (this.onIphone()) return 'iphone';
    const offers = this.window && 'onbeforeinstallprompt' in this.window;
    return offers ? 'menu' : 'other';
  });

  /** At start, because the browser makes its offer only once per page. */
  start(): void {
    const { window } = this;
    if (!window || this.inAndroidApp()) return;
    window.addEventListener('beforeinstallprompt', (event) => {
      // Our button in the settings asks, not a bar over the page.
      event.preventDefault();
      this.offer.set(event as InstallOffer);
    });
    window.addEventListener('appinstalled', () => this.installed.set(true));
    if (!isDevMode() && 'serviceWorker' in window.navigator) {
      // Without it only the page for no connection is missing.
      window.navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }

  /** True when the user said yes in the window of the browser. */
  async install(): Promise<boolean> {
    const offer = this.offer();
    if (!offer) return false;
    // One offer can be used once.
    this.offer.set(null);
    const { outcome } = await offer.prompt();
    if (outcome !== 'accepted') return false;
    this.installed.set(true);
    return true;
  }

  private runsInstalled(): boolean {
    const { window } = this;
    if (!window) return false;
    return (
      this.inAndroidApp() ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      // Safari's own, older sign.
      ('standalone' in window.navigator && window.navigator.standalone === true)
    );
  }

  private inAndroidApp(): boolean {
    return this.window !== null && 'androidBridge' in this.window;
  }

  private onIphone(): boolean {
    const navigator = this.window?.navigator;
    if (!navigator) return false;
    return (
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      // An iPad says it is a Mac, but no Mac has a touch screen.
      (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    );
  }
}
