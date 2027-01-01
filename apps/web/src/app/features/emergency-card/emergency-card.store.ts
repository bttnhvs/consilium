import type { EmergencyCardDto } from '@consilium/shared';
import { signalStore } from '@ngrx/signals';
import { withResource } from '../../core/api/with-resource';

export const EmergencyCardStore = signalStore(withResource<EmergencyCardDto>());
