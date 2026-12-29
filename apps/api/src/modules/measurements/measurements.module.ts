import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { Clock } from '../../common/clock';
import { MeasurementsController } from './measurements.controller';
import { MeasurementsRepository } from './measurements.repository';
import { MeasurementsService } from './measurements.service';

@Module({
  imports: [
    // Its own, so that programs without the auth module (worker, evals) start.
    // The controller sets the rate of the import.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
  ],
  controllers: [MeasurementsController],
  providers: [MeasurementsService, MeasurementsRepository, Clock],
  exports: [MeasurementsService],
})
export class MeasurementsModule {}
