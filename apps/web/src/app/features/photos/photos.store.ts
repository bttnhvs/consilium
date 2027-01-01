import type {
  PhotoSeriesDetailDto,
  PhotoSeriesListDto,
} from '@consilium/shared';
import { signalStore } from '@ngrx/signals';
import { withResource } from '../../core/api/with-resource';

/** Both are provided by their page, so they are fresh on every visit. */
export const PhotoSeriesListStore =
  signalStore(withResource<PhotoSeriesListDto>());
export const PhotoSeriesStore =
  signalStore(withResource<PhotoSeriesDetailDto>());
