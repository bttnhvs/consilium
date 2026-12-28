import { Module } from '@nestjs/common';
import { AgentsModule } from '../../agents/agents.module';
import { Clock } from '../../common/clock';
import { ConversationsController } from './conversations.controller';
import { ConversationsRepository } from './conversations.repository';
import { ConversationsService } from './conversations.service';

@Module({
  imports: [AgentsModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, ConversationsRepository, Clock],
})
export class ConversationsModule {}
