import { join } from 'node:path';

/** Files that come with the app; webpack copies them next to it. */
export const DEMO_FILES = join(__dirname, 'assets', 'demo');
