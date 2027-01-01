import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { decryptFile, encryptFile, parseEncryptionKey } from './file-crypto';

/**
 * Object storage for user files. Everything passes through AES-256-GCM
 * before it leaves the process, so the storage provider (RustFS locally,
 * R2 in production) only ever holds ciphertext.
 */
export abstract class StorageProvider {
  abstract put(key: string, content: Buffer): Promise<void>;
  abstract get(key: string): Promise<Buffer>;
  abstract delete(key: string): Promise<void>;
  /** Deletes everything under a prefix; returns how many files. */
  abstract deleteAll(prefix: string): Promise<number>;
}

/** Where every file of a user is. */
export const userFilesPrefix = (userId: string): string => `users/${userId}/`;

/** Keys never contain user-supplied names (docs/ARCHITECTURE.md). */
export function documentFileKey(userId: string, documentId: string): string {
  return `${userFilesPrefix(userId)}documents/${documentId}/original.pdf`;
}

/** A photo of the photo diary, whole or small. */
export function photoFileKey(
  userId: string,
  photoId: string,
  size: 'full' | 'thumb',
): string {
  return `${userFilesPrefix(userId)}photos/${photoId}/${size}.jpg`;
}

@Injectable()
export class EncryptedS3Storage
  extends StorageProvider
  implements OnApplicationBootstrap
{
  private readonly logger = new Logger(EncryptedS3Storage.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly key: Buffer;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super();
    this.bucket = config.S3_BUCKET;
    this.key = parseEncryptionKey(config.FILE_ENCRYPTION_KEY);
    this.client = new S3Client({
      endpoint: config.S3_ENDPOINT,
      region: config.S3_REGION,
      credentials: {
        accessKeyId: config.S3_ACCESS_KEY,
        secretAccessKey: config.S3_SECRET_KEY,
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
