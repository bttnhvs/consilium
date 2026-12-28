import { Controller, Get, Module } from '@nestjs/common';
import type { TimelineDto } from '@consilium/shared';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { TimelineRepository } from './timeline.repository';

@Controller('timeline')
export class TimelineController {
  constructor(private readonly timeline: TimelineRepository) {}

  @Get()
  async list(@CurrentAuth() auth: RequestAuth): Promise<TimelineDto> {
    return { items: await this.timeline.documents(auth.user.id) };
  }
}

@Module({
  controllers: [TimelineController],
  providers: [TimelineRepository],
})
export class TimelineModule {}
