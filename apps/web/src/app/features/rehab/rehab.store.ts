import type { RehabDto } from '@consilium/shared';
import { signalStore } from '@ngrx/signals';
import { withResource } from '../../core/api/with-resource';

/** Provided by the page, so it is fresh on every visit. */
export const RehabStore = signalStore(withResource<RehabDto>());
