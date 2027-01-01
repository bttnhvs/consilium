import type { SymptomsDto } from '@consilium/shared';
import { signalStore } from '@ngrx/signals';
import { withResource } from '../../core/api/with-resource';

/** Provided by the page, so it is fresh on every visit. */
export const SymptomsStore = signalStore(withResource<SymptomsDto>());
