import type { UsageDto } from '@consilium/shared';
import { signalStore } from '@ngrx/signals';
import { withResource } from '../../core/api/with-resource';

/** The AI usage of this month; the rest of the page needs no request. */
export const SettingsStore = signalStore(withResource<UsageDto>());
