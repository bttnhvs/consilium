import { Module } from '@nestjs/common';
import { Clock } from '../common/clock';
import { DocumentsModule } from '../modules/documents/documents.module';
import { LabsModule } from '../modules/labs/labs.module';
import { MeasurementsModule } from '../modules/measurements/measurements.module';
import { PhotosModule } from '../modules/photos/photos.module';
import { ProfileModule } from '../modules/profile/profile.module';
import { RehabModule } from '../modules/rehab/rehab.module';
import { SymptomsModule } from '../modules/symptoms/symptoms.module';
import { SearchModule } from '../modules/search/search.module';
import { AgentsController } from './agents.controller';
import { CaseFiles } from './case-file';
import { ConsultPipeline } from './consult-pipeline';
import { SafetyReviewer } from './review/safety-reviewer';
import { Router } from './router/router';
import { Synthesizer } from './synthesis/synthesizer';
import { SpecialistRunner } from './specialist-runner';
import { AgentTools } from './tools/agent-tools';

@Module({
  imports: [
    DocumentsModule,
    LabsModule,
    MeasurementsModule,
    PhotosModule,
    ProfileModule,
    RehabModule,
    SearchModule,
    SymptomsModule,
  ],
  controllers: [AgentsController],
  providers: [
    ConsultPipeline,
    CaseFiles,
    Router,
    SpecialistRunner,
    Synthesizer,
    SafetyReviewer,
    AgentTools,
    Clock,
  ],
  // The last three only for the quality check (src/eval).
  exports: [ConsultPipeline, CaseFiles, Router, SafetyReviewer],
})
export class AgentsModule {}
