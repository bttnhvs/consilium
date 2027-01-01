import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type {
  PhotoDto,
  PhotoSavedDto,
  PhotoSeriesDetailDto,
  PhotoSeriesListDto,
  PhotoUpload,
} from '@consilium/shared';
import { API_PREFIX } from '../../api-prefix';
import { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import { found } from '../../common/errors/found';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { PhotoRow } from '../../db/schema';
import {
  createFileToken,
  FILE_URL_TTL_SECONDS,
  verifyFileToken,
} from '../../providers/storage/signed-url';
import {
  photoFileKey,
  StorageProvider,
} from '../../providers/storage/storage.provider';
import { PhotosRepository } from './photos.repository';
import { preparePhoto } from './prepare-photo';

export type PhotoSize = 'full' | 'thumb';

@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name);

  constructor(
    private readonly repository: PhotosRepository,
    private readonly storage: StorageProvider,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(userId: string): Promise<PhotoSeriesListDto> {
    const [series, photos] = await Promise.all([
      this.repository.series(userId),
      this.repository.photos(userId),
    ]);
    const items = series.flatMap((item) => {
      const own = photos.filter(({ seriesId }) => seriesId === item.id);
      const latest = own.at(-1);
      return latest
        ? [{ ...item, count: own.length, latest: this.toPhoto(latest) }]
        : [];
    });
    return {
      items: items.sort((a, b) =>
        b.latest.takenOn.localeCompare(a.latest.takenOn),
      ),
    };
  }

  async get(userId: string, seriesId: string): Promise<PhotoSeriesDetailDto> {
    const [series, photos] = await Promise.all([
      this.repository.findSeries(userId, seriesId),
      this.repository.photos(userId, seriesId),
    ]);
    return {
      ...found(series),
      photos: photos.map((photo) => this.toPhoto(photo)),
    };
  }

  async add(
    userId: string,
    file: Buffer,
    { seriesId, title, bodyArea, takenOn, note }: PhotoUpload,
  ): Promise<PhotoSavedDto> {
    if (seriesId) found(await this.repository.findSeries(userId, seriesId));
    const prepared = await preparePhoto(file);
    if (!prepared) {
      throw new ApiException(
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
        'unsupported_file',
        'Unsupported file',
      );
    }
    const id = randomUUID();
    const storageKey = photoFileKey(userId, id, 'full');
    const thumbKey = photoFileKey(userId, id, 'thumb');
    try {
      await this.storage.put(storageKey, prepared.full);
      await this.storage.put(thumbKey, prepared.thumb);
      const saved = await this.repository.add(
        userId,
        { id, takenOn, note: note ?? null, storageKey, thumbKey },
        seriesId
          ? { seriesId }
          : { title: title ?? '', bodyArea: bodyArea ?? '' },
      );
      this.logger.log({ photoId: id }, 'Photo added');
      return { seriesId: saved };
    } catch (error) {
      // No picture stays behind without a row that could delete it.
      await Promise.allSettled([
        this.storage.delete(storageKey),
        this.storage.delete(thumbKey),
      ]);
      throw error;
    }
  }

  /** The files first: a row can be deleted again, a lost file cannot. */
  async delete(userId: string, id: string): Promise<void> {
    const photo = found(await this.repository.find(userId, id));
    await this.storage.delete(photo.storageKey);
    await this.storage.delete(photo.thumbKey);
    await this.repository.delete(userId, photo);
    this.logger.log({ photoId: id }, 'Photo deleted');
  }

  /** Resolves a signed link to the decrypted picture, or 404. */
  async content(id: string, size: PhotoSize, token: string): Promise<Buffer> {
    const userId = verifyFileToken(
      token,
      id,
      this.config.FILE_URL_SECRET,
      this.seconds(),
    );
    const photo = found(
      userId ? await this.repository.find(userId, id) : undefined,
    );
    return this.storage.get(
      size === 'thumb' ? photo.thumbKey : photo.storageKey,
    );
  }

  private seconds(): number {
    return Math.floor(this.clock.now().getTime() / 1000);
  }

  private toPhoto({ id, userId, takenOn, note }: PhotoRow): PhotoDto {
    const token = createFileToken(
      {
        userId,
        documentId: id,
        expires: this.seconds() + FILE_URL_TTL_SECONDS,
      },
      this.config.FILE_URL_SECRET,
    );
    const url = (size: PhotoSize) =>
      `/${API_PREFIX}/photos/${id}/${size}?token=${encodeURIComponent(token)}`;
    return { id, takenOn, note, url: url('full'), thumbUrl: url('thumb') };
  }
}
