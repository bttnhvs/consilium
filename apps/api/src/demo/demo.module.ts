import {
  Inject,
  Injectable,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { IngestionModule } from '../ingestion/ingestion.module';
import { InsightsModule } from '../modules/insights/insights.module';
import { LabsModule } from '../modules/labs/labs.module';
import { DemoSeeder } from './demo-seeder';
import { RecordingsController } from './recordings.controller';

/** A demo instance brings its patient along, ready before the first visit. */
@Injectable()
class DemoStart implements OnApplicationBootstrap {
  constructor(
    private readonly seeder: DemoSeeder,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.DEMO_MODE !== 'on') return;
    await this.seeder.copyFiles();
    await this.seeder.ensure();
  }
}

@Module({
  imports: [IngestionModule, InsightsModule, LabsModule],
  controllers: [RecordingsController],
  providers: [DemoSeeder, DemoStart],
  exports: [DemoSeeder],
})
export class DemoModule {}
