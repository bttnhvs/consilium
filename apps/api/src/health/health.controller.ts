import { Controller, Get } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
}

/** Liveness check for docker compose, CI and the hosting platform. */
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthStatus {
    return { status: 'ok' };
  }
}
