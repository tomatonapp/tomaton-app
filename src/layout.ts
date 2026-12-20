/**
 * The layout of an app as a whole: how many files it has and how much
 * they take together, that every path is the place of a type of file, and
 * that the files every app has are there. These cost least, so
 * `readApp` checks them before it reads any file. Where each type of
 * file is, is said by its own validator, under `app/`.
 */
import { Effect } from 'effect';
import { type InvalidApp, invalidFile, WHOLE_APP } from './common/failure.ts';
import { bytesInWords, type AppFiles } from './common/app_files.ts';
import { SCRIPT_FILE } from './app/frontend/script.ts';
import { STYLES_FILE } from './app/frontend/styles.ts';
import { MANIFEST_FILE } from './app/manifest.ts';
import { APP_ICON_FILE } from './app/metadata/app_icon.ts';
import { PICTURE_FILE } from './app/metadata/images/picture.ts';
import { DISPLAY_STRINGS_FILE } from './app/metadata/locale_directory/display_strings.ts';
import { APP_STRINGS_FILE } from './app/metadata/locale_directory/app_strings.ts';
import { DESCRIPTION_FILE } from './app/metadata/locale_directory/description.ts';
import { AGENT_ICON_FILE } from './app/metadata/agent_icons/agent_icon.ts';
import { TOMATON_FILE } from './app/schema/tomaton.ts';
import { AGENT_FILE } from './app/schema/agents/agent.ts';
import { APP_LIMITS } from './limits.ts';

/** The files every app has. */
export const REQUIRED_FILES = [MANIFEST_FILE, TOMATON_FILE, APP_ICON_FILE, SCRIPT_FILE] as const;

/** The place of the one file at `path`: a pattern that takes that path and no other, with every character of it taken as it is (a `.` is a dot). */
const placeOfFile = (path: string): RegExp => new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

/**
 * The place of each type of file, as a pattern of paths: every place a file
 * may have in an app. A type of which an app has one file says its
 * path, which its validator reads it by, and is made a pattern here.
 */
const PLACES: ReadonlyArray<RegExp> = [
	placeOfFile(MANIFEST_FILE),
	placeOfFile(TOMATON_FILE),
	AGENT_FILE,
	PICTURE_FILE,
	placeOfFile(APP_ICON_FILE),
	AGENT_ICON_FILE,
	DISPLAY_STRINGS_FILE,
	APP_STRINGS_FILE,
	DESCRIPTION_FILE,
	placeOfFile(SCRIPT_FILE),
	placeOfFile(STYLES_FILE),
];

/** What may be in each folder at the top of an app, said to whoever put something there that has no place. */
const WHAT_A_FOLDER_HOLDS: Readonly<Record<string, string>> = {
	schema: 'schema/ holds tomaton.json and agents/<n>.json, each agent by its number from 0',
	metadata:
		'metadata/ holds app-icon.png, images/<name>.png (a name of a-z, 0-9 and -), agent-icons/<n>.png, and the locale directories the manifest names (lowercase letters, digits and -), each holding display-strings.json, app-strings.json and description.md',
	frontend: 'frontend/ holds script.js and styles.css',
};

/** What an app holds, said to whoever put something there that has no place. */
const WHAT_AN_APP_HOLDS = 'an app holds manifest.json, schema/, metadata/ and frontend/';

const hasPlace = (file: string): boolean => PLACES.some((place) => place.test(file));

/** What may be where `file` was put. */
const placesNear = (file: string): string => WHAT_A_FOLDER_HOLDS[file.split('/')[0] ?? ''] ?? WHAT_AN_APP_HOLDS;

const checkFileCount = (files: AppFiles): Effect.Effect<void, InvalidApp> =>
	files.size <= APP_LIMITS.wholeApp.maxFiles ? Effect.void : invalidFile({ file: WHOLE_APP, message: `has ${files.size} files, and may have at most ${APP_LIMITS.wholeApp.maxFiles}` });

const totalBytesOf = (files: AppFiles): number => [...files.values()].reduce((total, bytes) => total + bytes.byteLength, 0);

/** Fails unless the files of the app, unfolded, take at most `APP_LIMITS.wholeApp.maxBytes` together. */
const checkTotalSize = (files: AppFiles): Effect.Effect<void, InvalidApp> => {
	const total = totalBytesOf(files);
	return total <= APP_LIMITS.wholeApp.maxBytes ? Effect.void : invalidFile({ file: WHOLE_APP, message: `takes ${total} bytes unfolded, and may take at most ${bytesInWords(APP_LIMITS.wholeApp.maxBytes)}` });
};

/** Fails at the first file, in the order the paths sort, that has no place in an app. */
const checkPlaces = (files: AppFiles): Effect.Effect<void, InvalidApp> => {
	const misplaced = [...files.keys()].sort().find((file) => !hasPlace(file));
	return misplaced === undefined ? Effect.void : invalidFile({ file: misplaced, message: `has no place in an app: ${placesNear(misplaced)}` });
};

/** Fails at the first file every app has that this one has not. */
const checkRequiredFiles = (files: AppFiles): Effect.Effect<void, InvalidApp> => {
	const missing = REQUIRED_FILES.find((file) => !files.has(file));
	return missing === undefined ? Effect.void : invalidFile({ file: missing, message: 'is missing: every app has it' });
};

/** Fails unless the app has few enough files, small enough together, each in the place of a type of file, with every file an app needs among them. */
export const checkLayout = Effect.fnUntraced(function* (files: AppFiles) {
	yield* checkFileCount(files);
	yield* checkTotalSize(files);
	yield* checkPlaces(files);
	yield* checkRequiredFiles(files);
});
