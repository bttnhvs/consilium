import { Module } from '@nestjs/common';
import { AgentsModule } from '../../agents/agents.module';
import { Clock } from '../../common/clock';
import { MeasurementsModule } from '../measurements/measurements.module';
import { ConversationsController } from './conversations.controller';
import { ConversationsRepository } from './conversations.repository';
import { ConversationsService } from './conversations.service';

@Module({
  imports: [AgentsModule, MeasurementsModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, ConversationsRepository, Clock],
  exports: [ConversationsService],
})
export class ConversationsModule {}
