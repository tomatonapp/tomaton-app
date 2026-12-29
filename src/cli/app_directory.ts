/** The folder of an app on this computer, read into `AppFiles`. It is the entry `@tomatonapp/tomaton-app/directory`. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { Data, Effect } from 'effect';
import type { AppFiles } from '../app/app_files.ts';
import { MANIFEST_FILE } from '../manifest/manifest.ts';

/** A folder, or something in it, cannot be read as the files of an app. `path` is where. */
export class UnreadableDirectory extends Data.TaggedError('UnreadableDirectory')<{ readonly path: string; readonly message: string }> {}

/** Gives what `read` reads at `path`, and fails when it throws. */
const readOrFail = <A>({ path, read }: { readonly path: string; readonly read: () => A }): Effect.Effect<A, UnreadableDirectory> =>
	Effect.try({ try: read, catch: (error) => new UnreadableDirectory({ path, message: error instanceof Error ? error.message : String(error) }) });

const readBytes = ({ directory, path }: { readonly directory: string; readonly path: string }): Effect.Effect<Uint8Array, UnreadableDirectory> =>
	readOrFail({ path: join(directory, path), read: () => new Uint8Array(readFileSync(join(directory, path))) });

const checkIsDirectory = Effect.fn(function* (path: string): Effect.fn.Return<void, UnreadableDirectory> {
	const isDirectory = yield* readOrFail({ path, read: () => statSync(path).isDirectory() });
	if (!isDirectory) {
		return yield* new UnreadableDirectory({ path, message: 'is not a directory' });
	}
});

/** Whether a path has a part that starts with a dot, which the system and an editor leave behind, such as `.DS_Store`. */
const isHidden = (path: string): boolean => path.split('/').some((part) => part.startsWith('.'));

/** Gives everything in `directory` and the folders inside it that is not hidden, each with its path from it, written with `/`, in the order the paths sort. */
const readEntriesUnder = (directory: string) =>
	readOrFail({ path: directory, read: () => readdirSync(directory, { recursive: true, withFileTypes: true }) }).pipe(
		Effect.map((entries) =>
			entries
				.map((entry) => ({ entry, path: relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/') }))
				.filter(({ path }) => !isHidden(path))
				.sort((one, other) => (one.path < other.path ? -1 : 1))),
	);

/** Gives every file under `directory` that is not hidden, by its path from it. Refuses a link and whatever else is neither a file nor a folder. */
export const readAppDirectory = Effect.fn(function* (directory: string): Effect.fn.Return<AppFiles, UnreadableDirectory> {
	yield* checkIsDirectory(directory);
	const entries = yield* readEntriesUnder(directory);
	const strange = entries.find(({ entry }) => !entry.isFile() && !entry.isDirectory());
	if (strange !== undefined) {
		return yield* new UnreadableDirectory({ path: join(directory, strange.path), message: 'is neither a file nor a folder: an app is files' });
	}
	const paths = entries.filter(({ entry }) => entry.isFile()).map(({ path }) => path);
	const files = yield* Effect.forEach(paths, (path) => readBytes({ directory, path }).pipe(Effect.map((bytes) => [path, bytes] as const)));
	return new Map(files);
});

/** Gives the files under `folder` of an app's folder `directory`, each by its path in the app, such as `schema/main.json`, and none when there is no such folder. */
export const readFolderOfApp = ({ directory, folder }: { readonly directory: string; readonly folder: string }): Effect.Effect<ReadonlyArray<readonly [string, Uint8Array]>, UnreadableDirectory> =>
	Effect.suspend(() =>
		existsSync(join(directory, folder))
			? readAppDirectory(join(directory, folder)).pipe(Effect.map((files) => [...files].map(([path, bytes]) => [`${folder}/${path}`, bytes] as const)))
			: Effect.succeed([]));

/** The folders of an app's folder that its frontend's types are generated from, beside its `manifest.json`. */
const TYPE_SOURCE_FOLDERS = ['schema', 'metadata'] as const;

/** Gives what the frontend types of an app are generated from (`readFrontendTypes`): the `manifest.json`, `schema/` and `metadata/` of `directory`, so that an app's own folder will do before its frontend is built. */
export const readTypeSourcesOfDirectory = Effect.fn(function* (directory: string): Effect.fn.Return<AppFiles, UnreadableDirectory> {
	yield* checkIsDirectory(directory);
	const manifest = yield* readBytes({ directory, path: MANIFEST_FILE });
	const folders = yield* Effect.forEach(TYPE_SOURCE_FOLDERS, (folder) => readFolderOfApp({ directory, folder }));
	return new Map([[MANIFEST_FILE, manifest], ...folders.flat()]);
});
