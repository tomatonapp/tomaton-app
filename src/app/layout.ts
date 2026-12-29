/** The folder of an app as a whole: how many files it has, how much they take, and that each is `manifest.json` or in one of its three folders. */
import { Effect } from 'effect';
import { type AppFiles, bytesInWords } from './app_files.ts';
import { type InvalidApp, invalidFile, WHOLE_APP } from './failure.ts';
import { APP_LIMITS } from './limits.ts';
import { MANIFEST_FILE } from '../manifest/manifest.ts';

const FOLDERS: ReadonlyArray<string> = ['schema/', 'metadata/', 'frontend/'];

const checkFileCount = ({ size }: AppFiles): Effect.Effect<void, InvalidApp> =>
	size <= APP_LIMITS.wholeApp.maxFiles ? Effect.void : invalidFile({ file: WHOLE_APP, message: `has ${size} files, and may have at most ${APP_LIMITS.wholeApp.maxFiles}` });

const checkTotalSize = (files: AppFiles): Effect.Effect<void, InvalidApp> => {
	const total = [...files.values()].reduce((sum, { byteLength }) => sum + byteLength, 0);
	return total <= APP_LIMITS.wholeApp.maxBytes ? Effect.void : invalidFile({ file: WHOLE_APP, message: `takes ${total} bytes unfolded, and may take at most ${bytesInWords(APP_LIMITS.wholeApp.maxBytes)}` });
};

const isInAnApp = (file: string): boolean => file === MANIFEST_FILE || FOLDERS.some((folder) => file.startsWith(folder));

const checkTopLevel = (files: AppFiles): Effect.Effect<void, InvalidApp> => {
	const misplaced = [...files.keys()].sort().find((file) => !isInAnApp(file));
	return misplaced === undefined ? Effect.void : invalidFile({ file: misplaced, message: 'has no place in an app: an app holds manifest.json, schema/, metadata/ and frontend/' });
};

/** Refuses an app with too many files, one too large, and one with a file outside its folders. What is in a folder is left to that folder's own check. */
export const checkLayout = Effect.fn(function* (files: AppFiles): Effect.fn.Return<void, InvalidApp> {
	yield* checkFileCount(files);
	yield* checkTotalSize(files);
	yield* checkTopLevel(files);
});

/** Refuses an app that has, in `folder`, a file that none of `places` matches, or lacks a file of `required`. `holds` says what may be in the folder. */
export const checkFolder = Effect.fn(function* ({ files, folder, places, required, holds }: {
	readonly files: AppFiles;
	readonly folder: string;
	readonly places: ReadonlyArray<RegExp>;
	readonly required: string;
	readonly holds: string;
}): Effect.fn.Return<void, InvalidApp> {
	const misplaced = [...files.keys()].sort().find((file) => file.startsWith(folder) && !places.some((place) => place.test(file)));
	if (misplaced !== undefined) {
		return yield* invalidFile({ file: misplaced, message: `has no place in an app: ${folder} holds ${holds}` });
	}
	if (!files.has(required)) {
		return yield* invalidFile({ file: required, message: 'is missing: every app has it' });
	}
});
