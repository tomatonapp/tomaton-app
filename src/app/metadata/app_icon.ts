/**
 * The validator of `metadata/app-icon.png`: the app's icon, made by
 * whoever makes the app, which the site shows beside the app's title on
 * its own pages. Every app has it, and it is the same for every locale.
 * It is a square PNG within `APP_LIMITS.appIcon`: how much it takes,
 * and how many pixels a side.
 */
import { checkSquarePngFile } from '../../common/png.ts';
import type { AppFiles } from '../../common/app_files.ts';
import { APP_LIMITS } from '../../limits.ts';

export const APP_ICON_FILE = 'metadata/app-icon.png';

/** Fails unless the app has the app's icon, a square PNG small enough. */
export const checkAppIcon = (files: AppFiles) =>
	checkSquarePngFile({ files, file: APP_ICON_FILE, maxBytes: APP_LIMITS.appIcon.maxBytes, maxSide: APP_LIMITS.appIcon.maxSide, whatItIs: "the app's icon" });
