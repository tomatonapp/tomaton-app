/**
 * The validator of `frontend/script.js`: the app's viewer and UX, built,
 * with its art and sounds inside as data: URLs. Every app has it, and
 * it takes at most `APP_LIMITS.script.maxBytes`. What it does is not
 * checked: it runs in the sandbox, under a policy that allows scripts and
 * nothing else.
 */
import { checkFileSize, type AppFiles } from '../../common/app_files.ts';
import { APP_LIMITS } from '../../limits.ts';

export const SCRIPT_FILE = 'frontend/script.js';

/** Fails unless the app has its script, of at most `APP_LIMITS.script.maxBytes`. */
export const checkScript = (files: AppFiles) => checkFileSize({ files, file: SCRIPT_FILE, maxBytes: APP_LIMITS.script.maxBytes });
