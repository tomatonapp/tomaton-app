import type { Effect } from 'effect';
import type { AppFiles } from '../app/app_files.ts';
import type { InvalidApp } from '../app/failure.ts';
import { APP_LIMITS } from '../app/limits.ts';
import { checkSquarePngFile } from './png.ts';

/** The app's icon, which is shown beside its title, the same for every locale. */
export const APP_ICON_FILE = 'metadata/app-icon.png';

/** Refuses an app whose icon is missing, or is no square PNG small enough. */
export const checkAppIcon = (files: AppFiles): Effect.Effect<void, InvalidApp> => checkSquarePngFile({ files, file: APP_ICON_FILE, ...APP_LIMITS.appIcon, whatItIs: "the app's icon" });
