import { Inject, Injectable } from '@nestjs/common';
import type { PhotoSeriesDto } from '@consilium/shared';
import { and, asc, eq } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { type PhotoRow, photos, photoSeries } from '../../db/schema';

export interface NewPhoto {
  id: string;
  takenOn: string;
  note: string | null;
  storageKey: string;
  thumbKey: string;
}

const seriesColumns = {
  id: photoSeries.id,
  title: photoSeries.title,
  bodyArea: photoSeries.bodyArea,
};

@Injectable()
export class PhotosRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async series(userId: string): Promise<PhotoSeriesDto[]> {
    return this.db
      .select(seriesColumns)
      .from(photoSeries)
      .where(eq(photoSeries.userId, userId));
  }

  async findSeries(
    userId: string,
    id: string,
  ): Promise<PhotoSeriesDto | undefined> {
    const [row] = await this.db
      .select(seriesColumns)
      .from(photoSeries)
      .where(and(eq(photoSeries.userId, userId), eq(photoSeries.id, id)));
    return row;
  }

  /** Oldest first; all series, or one. */
  async photos(userId: string, seriesId?: string): Promise<PhotoRow[]> {
    return this.db
      .select()
      .from(photos)
      .where(
        and(
          eq(photos.userId, userId),
          seriesId ? eq(photos.seriesId, seriesId) : undefined,
        ),
      )
      .orderBy(asc(photos.takenOn), asc(photos.createdAt));
  }

  async find(userId: string, id: string): Promise<PhotoRow | undefined> {
    const [row] = await this.db
      .select()
      .from(photos)
      .where(and(eq(photos.userId, userId), eq(photos.id, id)));
    return row;
  }

  /** Into a series of the user, or as the first one of a new series. */
  async add(
    userId: string,
    photo: NewPhoto,
    target: { seriesId: string } | { title: string; bodyArea: string },
  ): Promise<string> {
    return this.db.transaction(async (tx) => {
      let seriesId: string;
      if ('seriesId' in target) {
        ({ seriesId } = target);
      } else {
        const [row] = await tx
          .insert(photoSeries)
          .values({ ...target, userId })
          .returning({ id: photoSeries.id });
        if (!row) throw new Error('Photo series was not created');
        seriesId = row.id;
      }
      await tx.insert(photos).values({ ...photo, userId, seriesId });
      return seriesId;
    });
  }

  /** The last photo takes its series with it. */
  async delete(userId: string, { id, seriesId }: PhotoRow): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(photos)
        .where(and(eq(photos.userId, userId), eq(photos.id, id)));
      const left = await tx
        .select({ id: photos.id })
        .from(photos)
        .where(and(eq(photos.userId, userId), eq(photos.seriesId, seriesId)))
        .limit(1);
      if (left.length === 0) {
        await tx
          .delete(photoSeries)
          .where(
            and(eq(photoSeries.userId, userId), eq(photoSeries.id, seriesId)),
          );
      }
    });
  }
}
