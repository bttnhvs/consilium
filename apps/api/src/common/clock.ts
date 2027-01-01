import { Inject, Injectable } from '@nestjs/common';
import { DEMO_NOW } from '@consilium/shared';
import { APP_CONFIG, type AppConfig } from '../config/config.module';

/** The demo day ends before midnight, then starts again. */
const DEMO_SPAN_MS = 10 * 60 * 60_000;

/**
 * Injectable time source, so tests can move the clock. In the demo it is
 * always the same day; it still ticks, so durations can be measured.
 */
@Injectable()
export class Clock {
  private readonly started = Date.now();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  now(): Date {
    if (this.config.DEMO_MODE === 'off') return new Date();
    const elapsed = (Date.now() - this.started) % DEMO_SPAN_MS;
    return new Date(Date.parse(DEMO_NOW) + elapsed);
  }
}

/** For sessions: a cookie that expires in the demo's past is no cookie. */
@Injectable()
export class RealClock extends Clock {
  override now(): Date {
    return new Date();
  }
}
