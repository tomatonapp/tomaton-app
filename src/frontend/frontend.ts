/**
 * `frontend/`: the script and the styles of an app, built. What they do is not
 * checked: they are untrusted, and run in a sandboxed frame.
 */
import { Effect } from 'effect';
import { type AppFiles, checkFileSize } from '../app/app_files.ts';
import type { InvalidApp } from '../app/failure.ts';
import { checkFolder } from '../app/layout.ts';
import { APP_LIMITS } from '../app/limits.ts';

export const SCRIPT_FILE = 'frontend/script.js';

/** The script, and the styles, which an app may leave out. */
const PLACES: ReadonlyArray<RegExp> = [/^frontend\/script\.js$/, /^frontend\/styles\.css$/];

/** Refuses an app with no script, one too large, or another file in `frontend/`. */
export const checkFrontend = Effect.fn(function* (files: AppFiles): Effect.fn.Return<void, InvalidApp> {
	yield* checkFolder({ files, folder: 'frontend/', places: PLACES, required: SCRIPT_FILE, holds: 'script.js and styles.css' });
	yield* checkFileSize({ files, file: SCRIPT_FILE, maxBytes: APP_LIMITS.script.maxBytes });
});
