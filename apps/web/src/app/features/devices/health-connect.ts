import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Health, type HealthDataType } from '@capgo/capacitor-health';
import { type MeasurementKind, measurementKinds } from '@consilium/shared';
import { type PhoneSamples, pulseWindows } from './phone-readings';

const DATA_TYPES: Record<MeasurementKind, HealthDataType> = {
  weight: 'weight',
  body_fat: 'bodyFat',
  blood_pressure: 'bloodPressure',
  pulse: 'heartRate',
};
const READ = Object.values(DATA_TYPES);

/** True inside the Android app, false in every browser. */
export function inPhoneApp(): boolean {
  return Capacitor.getPlatform() === 'android';
}

/** Reads from Health Connect on the phone. It never writes there. */
@Injectable({ providedIn: 'root' })
export class HealthConnect {
  async available(): Promise<boolean> {
    return (await Health.isAvailable()).available;
  }

  /** What the user allows now; asks nothing. */
  async granted(): Promise<MeasurementKind[]> {
    return kindsOf(await Health.checkAuthorization({ read: READ }));
  }

  /** Opens the permission window of Android for what is still missing. */
  async request(): Promise<MeasurementKind[]> {
    return kindsOf(await Health.requestAuthorization({ read: READ }));
  }

  openSettings(): Promise<void> {
    return Health.openHealthConnectSettings();
  }

  async read(
    kinds: readonly MeasurementKind[],
    from: Date,
    to: Date,
  ): Promise<PhoneSamples> {
    const read = async (kind: MeasurementKind, start: Date, end: Date) => {
      if (!kinds.includes(kind)) return [];
      const { samples } = await Health.readSamples({
        dataType: DATA_TYPES[kind],
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        limit: 0, // all of them
      });
      return samples;
    };
    const [pressures, weights, fats] = await Promise.all([
      read('blood_pressure', from, to),
      read('weight', from, to),
      read('body_fat', from, to),
    ]);
    const pulses = [];
    // One after the other: Health Connect limits how fast an app may read.
    for (const window of pulseWindows(pressures)) {
      pulses.push(...(await read('pulse', window.from, window.to)));
    }
    return { pressures, pulses, weights, fats };
  }
}

function kindsOf(status: {
  readAuthorized: HealthDataType[];
}): MeasurementKind[] {
  return measurementKinds.filter((kind) =>
    status.readAuthorized.includes(DATA_TYPES[kind]),
  );
}
