import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Capacitor } from '@capacitor/core';
import type { DevicesDto, MeasurementKind } from '@consilium/shared';
import { AuthStore } from '../../core/auth/auth.store';
import { MeasurementsApi } from '../measurements/measurements.api';
import { HealthConnect } from './health-connect';
import { PhoneSync } from './phone-sync.service';

const DAY_MS = 86_400_000;

describe('PhoneSync', () => {
  const user = signal<{ id: string } | null>({ id: 'user-a' });
  let granted: MeasurementKind[];
  let phone: DevicesDto['phone'];
  let weights: number;
  const read = vi.fn();
  const send = vi.fn();

  const daysRead = () => {
    const [, from, to] = read.mock.lastCall as [unknown, Date, Date];
    return Math.round((to.getTime() - from.getTime()) / DAY_MS);
  };

  function setup(): PhoneSync {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: HealthConnect,
          useValue: {
            available: async () => true,
            granted: async () => granted,
            request: async () => granted,
            read,
          },
        },
        {
          provide: MeasurementsApi,
          useValue: {
            devices: async () => ({ phone, imports: [] }),
            sync: send,
          },
        },
        {
          provide: AuthStore,
          useValue: { user, isAuthenticated: () => user() !== null },
        },
      ],
    });
    return TestBed.inject(PhoneSync);
  }

  beforeEach(() => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
    localStorage.clear();
    localStorage.setItem('consilium.phone.account', 'user-a');
    user.set({ id: 'user-a' });
    granted = ['weight'];
    phone = {
      id: 'phone',
      lastSyncAt: new Date(Date.now() - DAY_MS).toISOString(),
      latest: [],
    };
    weights = 1;
    read.mockReset().mockImplementation(async () => ({
      pressures: [],
      pulses: [],
      fats: [],
      sleeps: [],
      steps: [],
      weights: Array.from({ length: weights }, (_, i) => ({
        value: 63,
        startDate: '2026-12-01T07:00:00Z',
        platformId: `w${i}`,
      })),
    }));
    send
      .mockReset()
      .mockImplementation(async (part: unknown[]) => ({ added: part.length }));
  });
  afterEach(() => vi.restoreAllMocks());

  it('reads 30 days first, then only since the last sync with an overlap', async () => {
    const sync = setup();
    expect(await sync.sync()).toEqual({ added: 1 });
    expect(daysRead()).toBe(30);
    await sync.sync();
    expect(daysRead()).toBe(8);
  });

  it('starts over after a broken sync or a new permission', async () => {
    weights = 201;
    const sync = setup();
    send
      .mockResolvedValueOnce({ added: 200 })
      .mockRejectedValueOnce(new Error());
    expect(await sync.sync()).toBeNull();
    expect(await sync.sync()).toEqual({ added: 201 });
    expect(daysRead()).toBe(30);

    granted = ['weight', 'body_fat'];
    await sync.sync();
    expect(daysRead()).toBe(30);
  });

  it('gives nothing to another account, even one connected elsewhere', async () => {
    user.set({ id: 'user-b' });
    const sync = setup();
    await sync.refresh();
    expect(sync.state()).toBe('not_connected');
    expect(await sync.sync()).toBeNull();
    expect(read).not.toHaveBeenCalled();

    // Until that user connects it: then it is theirs, from the beginning.
    expect(await sync.connect()).toBe(true);
    expect(daysRead()).toBe(30);
    user.set({ id: 'user-a' });
    expect(await sync.sync()).toBeNull();
    expect(sync.state()).toBe('not_connected');
  });

  it('is not revived by connecting another phone after a disconnect', async () => {
    const other = phone;
    phone = null;
    const sync = setup();
    await sync.refresh();
    phone = other;
    await sync.refresh();
    expect(sync.state()).toBe('not_connected');
  });

  it('marks only the first part as connecting', async () => {
    phone = null;
    weights = 201;
    await setup().connect();
    expect(send.mock.calls.map((call) => call[1])).toEqual([true, false]);
  });

  it('never sends to an account that signed in during the reading', async () => {
    const sync = setup();
    read.mockImplementation(async () => {
      user.set({ id: 'user-b' });
      return {
        pressures: [],
        pulses: [],
        weights: [],
        fats: [],
        sleeps: [],
        steps: [],
      };
    });
    expect(await sync.sync()).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('does not connect a disconnected phone by itself', async () => {
    phone = null;
    const sync = setup();
    expect(await sync.sync()).toBeNull();
    expect(sync.state()).toBe('not_connected');
    expect(send).not.toHaveBeenCalled();

    expect(await sync.connect()).toBe(true);
    expect(sync.state()).toBe('connected');
  });

  it('tells a missing permission from a missing connection', async () => {
    granted = [];
    const sync = setup();
    await sync.refresh();
    expect(sync.state()).toBe('denied');
    expect(await sync.connect()).toBe(false);
    expect(read).not.toHaveBeenCalled();
  });

  it('tells the server about a sync that found nothing', async () => {
    weights = 0;
    expect(await setup().sync()).toEqual({ added: 0 });
    expect(send).toHaveBeenCalledWith([], false);
  });
});
