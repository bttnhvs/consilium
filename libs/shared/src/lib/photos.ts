import * as z from 'zod/mini';
import { pastDateSchema } from './symptoms';

const text = (max: number) =>
  z.string().check(z.trim(), z.minLength(1), z.maxLength(max));

/**
 * Fields next to the file in POST /photos: into an existing series, or the
 * first photo of a new one. Form fields are text; an absent one is left out.
 */
export const photoUploadSchema = z
  .object({
    seriesId: z.optional(z.uuid()),
    title: z.optional(text(100)),
    bodyArea: z.optional(text(100)),
    takenOn: pastDateSchema,
    note: z.optional(text(500)),
  })
  .check(
    z.refine(({ seriesId, title, bodyArea }) =>
      seriesId ? !title && !bodyArea : Boolean(title && bodyArea),
    ),
  );
export type PhotoUpload = z.infer<typeof photoUploadSchema>;

export interface PhotoDto {
  id: string;
  takenOn: string;
  note: string | null;
  /** Links that work for five minutes. */
  url: string;
  thumbUrl: string;
}

export interface PhotoSeriesDto {
  id: string;
  title: string;
  /** In the user's words, such as "bal vállamon". */
  bodyArea: string;
}

/** GET /photo-series: the one with the latest photo first. */
export interface PhotoSeriesListDto {
  items: (PhotoSeriesDto & { count: number; latest: PhotoDto })[];
}

/** GET /photo-series/:id */
export interface PhotoSeriesDetailDto extends PhotoSeriesDto {
  /** Oldest first. */
  photos: PhotoDto[];
}

/** POST /photos */
export interface PhotoSavedDto {
  seriesId: string;
}
