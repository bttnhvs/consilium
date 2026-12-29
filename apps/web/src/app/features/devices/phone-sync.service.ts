import { DOCUMENT } from '@angular/common';
import {
  computed,
  effect,
  inject,
  Injectable,
  Injector,
  signal,
  untracked,
} from '@angular/core';
import {
  type DevicesDto,
  MAX_BATCH_READINGS,
  type MeasurementKind,
} from '@consilium/shared';
import { AuthStore } from '../../core/auth/auth.store';
import {
  readPreference,
  writePreference,
} from '../../core/storage/local-preference';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { MeasurementsApi } from '../measurements/measurements.api';
import { HealthConnect, inPhoneApp } from './health-connect';
import { batches, toReadings } from './phone-readings';

/**
 * unknown: not looked at yet; missing: no Health Connect on the phone;
 * not_connected: this account takes no readings from this phone; denied:
 * connected, but nothing may be read.
 */
export type PhoneState =
  'unknown' | 'missing' | 'not_connected' | 'denied' | 'connected';

/** Readings that arrived by a sync, or null when it did not run or failed. */
export type SyncResult = { added: number } | null;

const DAY_MS = 86_400_000;
/** Health Connect gives no older data without a further permission. */
const FIRST_DAYS = 30;
/** A maker's app may hand over a reading days after it was taken. */
const OVERLAP_DAYS = 7;
/** Opening the app again within this does not start another sync. */
const PAUSE_MS = 60_000;
/**
 * The account that was connected on this phone. The permission belongs to the
 * phone and the connection to the account: without this, someone else signing
 * in here would receive the readings of the owner of the phone.
 */
const OWNER_KEY = 'consilium.phone.account';
const COMPLETE_KEY = 'consilium.phone.complete';

/**
 * Takes the readings from Health Connect to the account when the app is
 * opened and on the button. Does nothing in a browser.
 */
@Injectable({ providedIn: 'root' })
export class PhoneSync {
  private readonly health = inject(HealthConnect);
  private readonly api = inject(MeasurementsApi);
  private readonly auth = inject(AuthStore);
  private readonly toasts = inject(ToastService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  readonly inApp = inPhoneApp();
  private readonly current = signal<PhoneState>('unknown');
  private readonly kinds = signal<readonly MeasurementKind[]>([]);
  private readonly running = signal(false);
  private readonly arrivals = signal(0);

  readonly state = this.current.asReadonly();
  readonly granted = this.kinds.asReadonly();
  readonly syncing = this.running.asReadonly();
  /** Goes up when a sync ended: pages with measurements load again. */
  readonly finished = this.arrivals.asReadonly();
  readonly denied = computed(() => this.current() === 'denied');

  private work: Promise<SyncResult> | null = null;
  private lastRun = 0;

  /** Called once, by the app component. */
  start(): void {
    if (!this.inApp) return;
    effect(
      () => {
        const signedIn = this.auth.isAuthenticated();
        untracked(() => {
          this.current.set('unknown');
          this.lastRun = 0;
          if (signedIn) void this.opened();
        });
      },
      { injector: this.injector },
    );
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') void this.opened();
    });
  }

  /** Looks at the permissions and the connection again. */
  async refresh(): Promise<void> {
    if (!this.inApp || !this.auth.isAuthenticated()) return;
    try {
      if (!(await this.health.available())) {
        this.kinds.set([]);
        this.current.set('missing');
        return;
      }
      const [granted, { phone }] = await Promise.all([
        this.health.granted(),
        this.api.devices(),
      ]);
      this.kinds.set(granted);
      this.current.set(
        !this.connectedHere(phone)
          ? 'not_connected'
          : granted.length
            ? 'connected'
            : 'denied',
      );
    } catch {
      // Offline or signed out: what was known stays.
    }
  }

  /** Asks for the permissions, then reads. False when none was given. */
  async connect(): Promise<boolean> {
    const granted = await this.health.request();
    this.kinds.set(granted);
    if (granted.length === 0) return false;
    if (!(await this.begin(true))) throw new Error('First sync failed');
    return true;
  }

  sync(): Promise<SyncResult> {
    return this.begin(false);
  }

  /** For the buttons: says how it went. */
  async syncAndTell(): Promise<void> {
    const result = await this.sync();
    if (result) {
      this.toasts.show(
        result.added ? 'devices.phone.synced' : 'devices.phone.nothingNew',
        { count: result.added },
      );
    } else if (this.current() === 'connected') {
      this.toasts.show('devices.phone.syncFailed');
    }
  }

  openSettings(): Promise<void> {
    return this.health.openSettings();
  }

  private async opened(): Promise<void> {
    await this.refresh();
    if (this.current() !== 'connected') return;
    if (Date.now() - this.lastRun < PAUSE_MS) return;
    await this.sync();
  }

  private connectedHere(phone: DevicesDto['phone']): boolean {
    const mine = readPreference(OWNER_KEY) === this.auth.user()?.id;
    // Disconnected elsewhere: connecting another phone must not revive this.
    if (!phone && mine) writePreference(OWNER_KEY, null);
    return phone !== null && mine;
  }

  private begin(connecting: boolean): Promise<SyncResult> {
    this.work ??= this.run(connecting).finally(() => (this.work = null));
    return this.work;
  }

  private async run(connecting: boolean): Promise<SyncResult> {
    const userId = this.auth.user()?.id;
    if (!this.inApp || !userId) return null;
    this.running.set(true);
    try {
      const [granted, { phone }] = await Promise.all([
        this.health.granted(),
        this.api.devices(),
      ]);
      this.kinds.set(granted);
      // Disconnected, or another account: only the user can connect it.
      if (!this.connectedHere(phone) && !connecting) {
        this.current.set('not_connected');
        return null;
      }
      if (granted.length === 0) {
        this.current.set('denied');
        return null;
      }
      // A sync that broke off, another account or a new permission starts
      // from the beginning; the server knows what it already has.
      const complete = `${userId}:${[...granted].sort().join()}`;
      const overlap =
        phone && readPreference(COMPLETE_KEY) === complete
          ? Date.parse(phone.lastSyncAt) - OVERLAP_DAYS * DAY_MS
          : 0;
      const now = Date.now();
      const from = Math.max(overlap, now - FIRST_DAYS * DAY_MS);
      const readings = toReadings(
        await this.health.read(granted, new Date(from), new Date(now)),
      );

      writePreference(COMPLETE_KEY, null);
      let added = 0;
      // Sent when empty too: it tells the server that the phone was here.
      const parts = readings.length
        ? batches(readings, MAX_BATCH_READINGS)
        : [[]];
      for (const [i, part] of parts.entries()) {
        // Someone else may have signed in meanwhile.
        if (this.auth.user()?.id !== userId) return null;
        // Disconnecting meanwhile makes the server refuse the next part.
        added += (await this.api.sync(part, connecting && i === 0)).added;
      }
      writePreference(OWNER_KEY, userId);
      writePreference(COMPLETE_KEY, complete);
      this.current.set('connected');
      this.lastRun = now;
      this.arrivals.update((n) => n + 1);
      return { added };
    } catch {
      return null;
    } finally {
      this.running.set(false);
    }
  }
}
