import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { AppConfig } from '../../config/config.module';
import { decryptFile, encryptFile, parseEncryptionKey } from './file-crypto';
import { StorageProvider } from './storage.provider';

export class EncryptedS3Storage
  extends StorageProvider
  implements OnApplicationBootstrap
{
  private readonly logger = new Logger(EncryptedS3Storage.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly key: Buffer;

  constructor(config: AppConfig) {
    super();
    const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY } = config;
    if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY || !S3_SECRET_KEY) {
      throw new Error('Object storage is not configured');
    }
    this.bucket = S3_BUCKET;
    this.key = parseEncryptionKey(config.FILE_ENCRYPTION_KEY);
    this.client = new S3Client({
      endpoint: S3_ENDPOINT,
      region: config.S3_REGION,
      credentials: {
        accessKeyId: S3_ACCESS_KEY,
        secretAccessKey: S3_SECRET_KEY,
      },
      // RustFS/MinIO-style endpoints use path-style bucket addressing.
      forcePathStyle: true,
    });
  }

  /** Creates the bucket on first start (local development). */
  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
      this.logger.log({ bucket: this.bucket }, 'Created storage bucket');
    }
  }

  async put(key: string, content: Buffer): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: encryptFile(content, this.key),
        ContentType: 'application/octet-stream',
      }),
    );
  }

  async get(key: string): Promise<Buffer> {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!result.Body) {
      throw new Error('Empty object body');
    }
    const bytes = await result.Body.transformToByteArray();
    return decryptFile(Buffer.from(bytes), this.key);
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async deleteAll(prefix: string): Promise<number> {
    let deleted = 0;
    let token: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: token,
        }),
      );
      for (const { Key } of page.Contents ?? []) {
        if (!Key) continue;
        await this.delete(Key);
        deleted++;
      }
      token = page.NextContinuationToken;
    } while (token);
    return deleted;
  }
}
