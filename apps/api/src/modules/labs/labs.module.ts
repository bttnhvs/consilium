import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { LabsBuilder } from './labs-builder';
import { LabsController } from './labs.controller';
import { LabsRepository } from './labs.repository';
import { LabsService } from './labs.service';

@Module({
  imports: [DocumentsModule],
  controllers: [LabsController],
  providers: [LabsService, LabsRepository, LabsBuilder],
  exports: [LabsService, LabsBuilder, LabsRepository],
})
export class LabsModule {}
