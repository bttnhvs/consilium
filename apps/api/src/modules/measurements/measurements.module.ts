import { Module } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { MeasurementsController } from './measurements.controller';
import { MeasurementsRepository } from './measurements.repository';
import { MeasurementsService } from './measurements.service';

@Module({
  controllers: [MeasurementsController],
  providers: [MeasurementsService, MeasurementsRepository, Clock],
  exports: [MeasurementsService],
})
export class MeasurementsModule {}
