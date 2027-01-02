import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type BatchResultDto,
  type DevicesDto,
  type ImportOptions,
  type ImportPreviewDto,
  type ImportResultDto,
  isDailyKind,
  isVeryHighPressure,
  KIND_METRIC,
  MAX_IMPORT_LINES,
  type MeasurementBatch,
  type MeasurementKind,
  measurementKinds,
  type MeasurementsDto,
  type MeasurementSeriesDto,
  type MeasurementsOverviewDto,
  type ReadingDto,
  type ReadingInput,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { addDays } from '../../common/dates';
import { ApiException } from '../../common/errors/api.exception';
import { dayOf } from '../conversations/day';
import { dailyReadings, dailyTotals, wholeDays } from './daily';
import { startOfDay } from './local-time';
import { MeasurementsRepository } from './measurements.repository';
import { parseImport, type ParsedImport } from './parse-import';
import { decodeText } from './read-csv';
import {
  type NewReading,
  roundValues,
  toReadings,
  valueKeys,
} from './readings';
import { DAY_MS, mainValue, summarize, weeklyAverage } from './summary';

const OVERVIEW_DAYS = 30;
const SHOWN_PROBLEMS = 5;
const SAMPLE = 3;

/** Readings of a kind in a period, as they were at its end. */
export interface MeasurementSeries {
  kind: MeasurementKind;
  from: Date;
  to: Date;
}

export interface NewestReading {
  kind: MeasurementKind;
  measuredAt: Date;
}

export interface ImportFile {
  buffer: Buffer;
  originalName: string;
}

@Injectable()
export class MeasurementsService {
  constructor(
    private readonly repository: MeasurementsRepository,
    private readonly clock: Clock,
  ) {}

  async list(
    userId: string,
    kind: MeasurementKind,
    days: number,
  ): Promise<MeasurementsDto> {
    const now = this.clock.now();
    const from = startOf(kind, now, days);
    const [readings, pressure, latest, phone] = await Promise.all([
      // A week more, for the first points of the weekly average.
      this.stored(userId, kind, daysBefore(from, 8), now),
      this.stored(userId, 'blood_pressure', daysBefore(now, 1), now),
      this.repository.latest(userId),
      this.repository.phone(userId),
    ]);
    const shown = readings.filter((r) => r.measuredAt >= from.toISOString());
    const newest = pressure.find((r) => r.source === 'health_connect');
    const daily = isDailyKind(kind)
      ? dailyTotals(
          kind,
          dailyReadings(kind, readings),
          dayOf(from),
          dayOf(now),
        )
      : [];
    return {
      kind,
      days,
      readings: shown,
      weekly: isDailyKind(kind) ? [] : weeklyAverage(kind, readings, from),
      daily,
      stats: summarize(kind, this.counted(kind, shown, now)),
      hasAny: latest.length > 0,
      lastSyncAt: phone?.lastSyncAt.toISOString() ?? null,
      veryHigh: newest && isVeryHighPressure(newest.values) ? newest : null,
    };
  }

  /** Readings of a kind in a period, newest first. */
  async readings(
    userId: string,
    kind: MeasurementKind,
    from: Date,
    to: Date,
  ): Promise<ReadingDto[]> {
    return this.counted(kind, await this.stored(userId, kind, from, to), to);
  }

  private async stored(
    userId: string,
    kind: MeasurementKind,
    from: Date,
    to: Date,
  ): Promise<ReadingDto[]> {
    return toReadings(
      await this.repository.list(userId, KIND_METRIC[kind], from, to),
    );
  }

  /** What averages are made of: for sleep and steps, the days that are over. */
  private counted(
    kind: MeasurementKind,
    readings: readonly ReadingDto[],
    to: Date,
  ): ReadingDto[] {
    return isDailyKind(kind)
      ? wholeDays(kind, dailyReadings(kind, readings), dayOf(to))
      : [...readings];
  }

  /** Everyone with a reading in the period; for background jobs only. */
  usersMeasured(from: Date, to: Date): Promise<string[]> {
    return this.repository.usersMeasured(from, to);
  }

  /**
   * What an agent answers from, and later the source shown with the answer:
   * the same readings, except the ones deleted since.
   */
  async series(
    userId: string,
    { kind, from, to }: MeasurementSeries,
  ): Promise<MeasurementSeriesDto> {
    // A day cut in half would count as a day with little sleep.
    const start = isDailyKind(kind)
      ? startOfDay(addDays(dayOf(from), 1))
      : from;
    const readings = this.counted(
      kind,
      toReadings(
        await this.repository.list(userId, KIND_METRIC[kind], start, to, to),
      ),
      to,
    );
    return { readings, stats: summarize(kind, readings) };
  }

  /** The kinds that have a reading, with the time of the newest one. */
  async newest(userId: string): Promise<NewestReading[]> {
    const latest = await this.repository.latest(userId);
    return measurementKinds.flatMap((kind) => {
      const row = latest.find((r) => r.metric === KIND_METRIC[kind]);
      return row ? [{ kind, measuredAt: row.measuredAt }] : [];
    });
  }

  async overview(userId: string): Promise<MeasurementsOverviewDto> {
    const now = this.clock.now();
    const latest = await this.repository.latest(userId);
    const cards = await Promise.all(
      measurementKinds.map(async (kind) => {
        const last = latest.find((row) => row.metric === KIND_METRIC[kind]);
        if (!last) return [];
        const from = startOf(kind, now, OVERVIEW_DAYS);
        const recent = last.measuredAt >= from;
        const readings = await this.readings(
          userId,
          kind,
          recent
            ? from
            : isDailyKind(kind)
              ? startOfDay(dayOf(last.measuredAt))
              : last.measuredAt,
          now,
        );
        const [newest] = readings;
        if (!newest) return [];
        const points = readings.map((r) => mainValue(kind, r)).reverse();
        const [first] = points;
        return [
          {
            kind,
            latest: newest,
            stats: recent ? summarize(kind, readings) : null,
            change:
              recent && points.length > 1 && first !== undefined
                ? Number((mainValue(kind, newest) - first).toFixed(1))
                : null,
            points: recent ? points : [],
          },
        ];
      }),
    );
    return { cards: cards.flat() };
  }

  async add(userId: string, input: ReadingInput): Promise<void> {
    await this.repository.add(userId, 'manual', [
      {
        externalId: randomUUID(),
        measuredAt: new Date(input.measuredAt),
        device: null,
        values: roundValues(input.values),
      },
    ]);
  }

  async remove(userId: string, id: string): Promise<void> {
    found(await this.repository.remove(userId, id));
  }

  async sync(userId: string, batch: MeasurementBatch): Promise<BatchResultDto> {
    if (!batch.connect && !(await this.repository.phone(userId))) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        'conflict',
        'The phone is not connected',
      );
    }
    const added = await this.repository.add(
      userId,
      'health_connect',
      batch.readings.map((reading) => ({
        ...reading,
        measuredAt: new Date(reading.measuredAt),
        values: roundValues(reading.values),
      })),
    );
    const now = this.clock.now();
    if (batch.connect) await this.repository.connectPhone(userId, now);
    else await this.repository.markSynced(userId, now);
    return { added };
  }

  async previewImport(
    userId: string,
    file: ImportFile,
    options: ImportOptions,
  ): Promise<ImportPreviewDto> {
    const parsed = this.parse(file, options);
    const fresh = await this.newOnly(userId, parsed.readings);
    return {
      columns: parsed.columns,
      dateOrderNeeded: parsed.dateOrderNeeded,
      dateOrder: parsed.dateOrder,
      fresh: fresh.length,
      known: parsed.readings.length - fresh.length,
      problems: parsed.problems.slice(0, SHOWN_PROBLEMS),
      problemCount: parsed.problems.length,
      sample: parsed.readings.slice(0, SAMPLE).map((reading) => ({
        measuredAt: reading.measuredAt.toISOString(),
        values: reading.values,
      })),
    };
  }

  async import(
    userId: string,
    file: ImportFile,
    options: ImportOptions,
  ): Promise<ImportResultDto> {
    const parsed = this.parse(file, options);
    if (parsed.dateOrderNeeded && !parsed.dateOrder) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'bad_request',
        'The date order of the file is ambiguous',
      );
    }
    const fresh = await this.newOnly(userId, parsed.readings);
    if (fresh.length === 0) return { imported: 0 };
    return {
      imported: await this.repository.addImport(
        userId,
        file.originalName.slice(0, 200),
        fresh,
      ),
    };
  }

  async removeImport(userId: string, id: string): Promise<void> {
    found(await this.repository.removeImport(userId, id));
  }

  async devices(userId: string): Promise<DevicesDto> {
    const [phone, synced, imports] = await Promise.all([
      this.repository.phone(userId),
      this.repository.latest(userId, 'health_connect'),
      this.repository.listImports(userId),
    ]);
    return {
      phone: phone
        ? {
            id: phone.id,
            lastSyncAt: phone.lastSyncAt.toISOString(),
            latest: measurementKinds.flatMap((kind) => {
              const row = synced.find((r) => r.metric === KIND_METRIC[kind]);
              return row
                ? [
                    {
                      kind,
                      device: row.device,
                      measuredAt: row.measuredAt.toISOString(),
                    },
                  ]
                : [];
            }),
          }
        : null,
      imports: imports.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      })),
    };
  }

  /** The readings stay; only the phone is forgotten. */
  async removeDevice(userId: string, id: string): Promise<void> {
    found(await this.repository.removeDevice(userId, id));
  }

  private parse(file: ImportFile, options: ImportOptions): ParsedImport {
    const text = decodeText(file.buffer);
    // Reading runs on the thread that serves everyone else.
    if (text.split('\n', MAX_IMPORT_LINES + 1).length > MAX_IMPORT_LINES) {
      throw new ApiException(
        HttpStatus.PAYLOAD_TOO_LARGE,
        'payload_too_large',
        'The file has too many lines',
      );
    }
    return parseImport(text, options, this.clock.now());
  }

  /** Leaves out what is stored already, by any source, or repeated. */
  private async newOnly(
    userId: string,
    readings: readonly NewReading[],
  ): Promise<NewReading[]> {
    if (readings.length === 0) return [];
    const times = readings.map((r) => r.measuredAt.getTime());
    const min = times.reduce((a, b) => Math.min(a, b));
    const max = times.reduce((a, b) => Math.max(a, b));
    const stored = await this.repository.values(
      userId,
      new Date(min - 60_000),
      new Date(max + 60_000),
    );
    const known = new Set(
      stored.flatMap(({ metric, value, measuredAt }) =>
        value === null ? [] : valueKeys(measuredAt, { [metric]: value }),
      ),
    );
    return readings.filter(({ measuredAt, values }) => {
      const keys = valueKeys(measuredAt, values);
      // One match is enough: the same reading, perhaps without its pulse.
      if (keys.some((key) => known.has(key))) return false;
      for (const key of keys) known.add(key);
      return true;
    });
  }
}

const daysBefore = (date: Date, days: number) =>
  new Date(date.getTime() - days * DAY_MS);

/** Sleep and steps have whole days, today included; the rest has hours. */
const startOf = (kind: MeasurementKind, now: Date, days: number) =>
  isDailyKind(kind)
    ? startOfDay(addDays(dayOf(now), 1 - days))
    : daysBefore(now, days);

function found(changed: boolean): void {
  if (!changed) {
    throw new ApiException(
      HttpStatus.NOT_FOUND,
      'not_found',
      'No such item for this user',
    );
  }
}
