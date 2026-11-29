import { Global, Module } from '@nestjs/common';
import { EncryptedS3Storage, StorageProvider } from './storage.provider';

@Global()
@Module({
  providers: [{ provide: StorageProvider, useClass: EncryptedS3Storage }],
  exports: [StorageProvider],
})
export class StorageModule {}
