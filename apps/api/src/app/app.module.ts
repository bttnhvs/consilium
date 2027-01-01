import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ApiExceptionFilter } from '../common/errors/api-exception.filter';
import { ConfigModule } from '../config/config.module';
import { DatabaseModule } from '../db/database.module';
import { ExplanationsModule } from '../modules/explanations/explanations.module';
import { HealthModule } from '../health/health.module';
import { DemoModule } from '../demo/demo.module';
import { LoggingModule } from '../logging/logging.module';
import { AccountModule } from '../modules/account/account.module';
import { EmergencyCardModule } from '../modules/emergency-card/emergency-card.module';
import { SharesModule } from '../modules/shares/shares.module';
import { AuthModule } from '../modules/auth/auth.module';
import { IngestionModule } from '../ingestion/ingestion.module';
import { ConversationsModule } from '../modules/conversations/conversations.module';
import { DocumentsModule } from '../modules/documents/documents.module';
import { EmbeddingModule } from '../providers/embedding/embedding.module';
import { SearchModule } from '../modules/search/search.module';
import { InsightsModule } from '../modules/insights/insights.module';
import { LabsModule } from '../modules/labs/labs.module';
import { MeasurementsModule } from '../modules/measurements/measurements.module';
import { RemindersModule } from '../modules/reminders/reminders.module';
import { SymptomsModule } from '../modules/symptoms/symptoms.module';
import { VisitModule } from '../modules/visit/visit.module';
import { PhotosModule } from '../modules/photos/photos.module';
import { RehabModule } from '../modules/rehab/rehab.module';
import { ProfileModule } from '../modules/profile/profile.module';
import { TimelineModule } from '../modules/timeline/timeline.module';
import { LlmModule } from '../providers/llm/llm.module';
import { QueueModule } from '../providers/queue/queue.module';
import { StorageModule } from '../providers/storage/storage.module';

@Module({
  imports: [
    ConfigModule,
    LoggingModule,
    DatabaseModule,
    StorageModule,
    QueueModule,
    LlmModule,
    EmbeddingModule,
    AuthModule,
    DocumentsModule,
    IngestionModule,
    SearchModule,
    LabsModule,
    TimelineModule,
    MeasurementsModule,
    InsightsModule,
    RemindersModule,
    SymptomsModule,
    PhotosModule,
    RehabModule,
    VisitModule,
    ProfileModule,
    ConversationsModule,
    ExplanationsModule,
    AccountModule,
    SharesModule,
    EmergencyCardModule,
    DemoModule,
    HealthModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
