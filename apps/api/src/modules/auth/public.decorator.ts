import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/**
 * Every route requires a session by default (secure by default).
 * Mark the few that do not, such as login and health, with @Public().
 */
export const Public = () => SetMetadata(IS_PUBLIC, true);
