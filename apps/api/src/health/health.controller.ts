import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { DatabaseLifecycle } from '../db/database.module';
import { Public } from '../modules/auth/public.decorator';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
}

/** Health check for docker compose, CI and the hosting platform. */
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseLifecycle) {}

  @Get()
  async check(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthStatus> {
    const up = await this.database.isReachable();
    if (!up) {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return { status: up ? 'ok' : 'degraded', database: up ? 'up' : 'down' };
  }
}
