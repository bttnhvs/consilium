import type { SharesDto } from '@consilium/shared';
import { signalStore } from '@ngrx/signals';
import { withResource } from '../../core/api/with-resource';

export const SharesStore = signalStore(withResource<SharesDto>());
