import { Module } from '@nestjs/common';
import { Clock } from '../common/clock';
import { DocumentsModule } from '../modules/documents/documents.module';
import { LabsModule } from '../modules/labs/labs.module';
import { ProfileModule } from '../modules/profile/profile.module';
import { SearchModule } from '../modules/search/search.module';
import { SpecialistRunner } from './specialist-runner';
import { AgentTools } from './tools/agent-tools';

@Module({
  imports: [DocumentsModule, LabsModule, ProfileModule, SearchModule],
  providers: [SpecialistRunner, AgentTools, Clock],
  exports: [SpecialistRunner],
})
export class AgentsModule {}
