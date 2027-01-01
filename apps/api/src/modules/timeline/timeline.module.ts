import { Controller, Get, Module } from '@nestjs/common';
import type { TimelineDto } from '@consilium/shared';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SymptomsModule } from '../symptoms/symptoms.module';
import { SymptomsRepository } from '../symptoms/symptoms.repository';
import { mergeTimeline } from './merge-timeline';
import { TimelineRepository } from './timeline.repository';

@Controller('timeline')
export class TimelineController {
  constructor(
    private readonly timeline: TimelineRepository,
    private readonly symptoms: SymptomsRepository,
  ) {}

  @Get()
  async list(@CurrentAuth() auth: RequestAuth): Promise<TimelineDto> {
    const [documents, symptoms] = await Promise.all([
      this.timeline.documents(auth.user.id),
      this.symptoms.list(auth.user.id),
    ]);
    return { items: mergeTimeline(documents, symptoms) };
  }
}

@Module({
  imports: [SymptomsModule],
  controllers: [TimelineController],
  providers: [TimelineRepository],
})
export class TimelineModule {}
