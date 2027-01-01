import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { DiskStorage } from './disk-storage';
import { EncryptedS3Storage } from './s3-storage';
import { StorageProvider } from './storage.provider';

@Global()
@Module({
  providers: [
    {
      provide: StorageProvider,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): StorageProvider =>
        config.DEMO_MODE === 'on'
          ? new DiskStorage(
              join(tmpdir(), 'consilium-demo'),
              config.FILE_ENCRYPTION_KEY,
            )
          : new EncryptedS3Storage(config),
    },
  ],
  exports: [StorageProvider],
})
export class StorageModule {}
