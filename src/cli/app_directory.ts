/**
 * A directory read into `AppFiles`, so that an app on this computer
 * is checked as the site checks one it is sent. It is the
 * app's second entry, `@tomatonapp/tomaton-app/directory`, apart from the
 * first because it imports `node:fs`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { Data, Effect } from 'effect';
import type { AppFiles } from '../common/app_files.ts';

/** The directory, or something in it, cannot be read as the files of an app. `path` is where, as it was given or under it. */
export class UnreadableDirectory extends Data.TaggedError('UnreadableDirectory')<{ readonly path: string; readonly message: string }> {}

/** Whether a path from the directory has a part that starts with a dot: what the system leaves behind (`.DS_Store`), and folders such as `.git`. */
const isHidden = (path: string): boolean => path.split('/').some((part) => part.startsWith('.'));

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const checkIsDirectory = (directory: string) =>
	Effect.try({
		try: () => statSync(directory).isDirectory(),
		catch: (error) => new UnreadableDirectory({ path: directory, message: messageOf(error) }),
	}).pipe(Effect.flatMap((isDirectory) => (isDirectory ? Effect.void : Effect.fail(new UnreadableDirectory({ path: directory, message: 'is not a directory' })))));

/** Everything in `directory` and the folders inside it, each with its path from `directory`, written with `/`. */
const entriesUnder = (directory: string) =>
	Effect.try({
		try: () => readdirSync(directory, { recursive: true, withFileTypes: true }).map((entry) => ({ entry, path: relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/') })),
		catch: (error) => new UnreadableDirectory({ path: directory, message: messageOf(error) }),
	});

const readBytes = ({ directory, path }: { readonly directory: string; readonly path: string }) =>
	Effect.try({
		try: () => new Uint8Array(readFileSync(join(directory, path))),
		catch: (error) => new UnreadableDirectory({ path: join(directory, path), message: messageOf(error) }),
	});

/**
 * Every file under `directory`, by its path from it, in the order the paths
 * sort, with what is hidden left out. Fails when the directory cannot be
 * read, or holds a link or anything else that is neither a file nor a
 * folder: an app is files.
 */
export const readAppDirectory = Effect.fnUntraced(function* (directory: string) {
	yield* checkIsDirectory(directory);
	const entries = (yield* entriesUnder(directory)).filter(({ path }) => !isHidden(path)).sort((one, other) => (one.path < other.path ? -1 : 1));
	const strange = entries.find(({ entry }) => !entry.isFile() && !entry.isDirectory());
	if (strange !== undefined) {
		return yield* new UnreadableDirectory({ path: join(directory, strange.path), message: 'is neither a file nor a folder: an app is files' });
	}
	const filePaths = entries.filter(({ entry }) => entry.isFile()).map(({ path }) => path);
	const read = yield* Effect.forEach(filePaths, (path) => readBytes({ directory, path }).pipe(Effect.map((bytes) => [path, bytes] as const)));
	const files: AppFiles = new Map(read);
	return files;
});

/** The folders of an app's folder that an app takes as they are, beside its `manifest.json`: what its frontend's types are generated from is in them. */
const TYPE_SOURCE_FOLDERS = ['schema', 'metadata'] as const;

/** The files under `folder` of `directory`, by their paths in the app (`schema/tomaton.json`); none when there is no such folder. */
export const readFolderOfApp = ({ directory, folder }: { readonly directory: string; readonly folder: string }) =>
	Effect.suspend(() =>
		existsSync(join(directory, folder))
			? readAppDirectory(join(directory, folder)).pipe(Effect.map((files) => [...files].map(([path, bytes]) => [`${folder}/${path}`, bytes] as const)))
			: Effect.succeed([]),
	);

/**
 * What an app's frontend types are generated from (`readFrontendTypes`): the
 * `manifest.json` of `directory`, and every file under its `schema/` and
 * `metadata/`, so an app's own folder will do before its frontend is built.
 * Fails as `readAppDirectory` does, and when there is no `manifest.json`.
 */
export const readTypeSourcesOfDirectory = Effect.fnUntraced(function* (directory: string) {
	yield* checkIsDirectory(directory);
	const manifest = yield* readBytes({ directory, path: 'manifest.json' });
	const folders = yield* Effect.forEach(TYPE_SOURCE_FOLDERS, (folder) => readFolderOfApp({ directory, folder }));
	const files: AppFiles = new Map([['manifest.json', manifest], ...folders.flat()]);
	return files;
});
