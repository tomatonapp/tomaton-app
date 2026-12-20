/**
 * An app built from its folder and written as a directory: its
 * `manifest.json`, `schema/` and `metadata/` as they are (what is hidden left
 * out), and its viewer bundled as `frontend/script.js` and
 * `frontend/styles.css`; nothing else of the folder goes in. It is the entry
 * `@tomatonapp/tomaton-app/build`.
 *
 * The app is put together in memory and checked with `readApp` before
 * anything is written, so what is checked is what is written, the frontend
 * too.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { Data, Effect } from 'effect';
import type { AppFiles } from '../common/app_files.ts';
import { type InvalidApp, messageOfInvalidApp } from '../common/failure.ts';
import { readApp } from '../index.ts';
import { readFolderOfApp, type UnreadableDirectory } from './app_directory.ts';
import { shownPath } from './app_folder.ts';
import { bundleViewer, type NoViewer, requireViewerOf, type ViewerBundle, type ViewerDoesNotBuild } from './viewer_bundle.ts';

/** The app's folder has no `manifest.json`, so it is not an app yet. */
export class NoManifest extends Data.TaggedError('NoManifest')<{ readonly manifestFile: string }> {}

/** Why a directory cannot be written afresh: it is the app's folder, is in it (but its `dist/`) or holds it; it is a file; or it holds something that is not an app. */
export type OutDirectoryReason = 'overlaps the app' | 'not a directory' | 'not an app';

/** `outDirectory` cannot be written afresh, which removes what is in it. */
export class OutDirectoryRefused extends Data.TaggedError('OutDirectoryRefused')<{ readonly outDirectory: string; readonly appFolder: string; readonly reason: OutDirectoryReason }> {}

/** The app built from `appFolder` is not a valid app: `failure` says which file is wrong, and why. */
export class InvalidBuiltApp extends Data.TaggedError('InvalidBuiltApp')<{ readonly appFolder: string; readonly failure: InvalidApp }> {}

export type BuildFailure = NoManifest | OutDirectoryRefused | UnreadableDirectory | NoViewer | ViewerDoesNotBuild | InvalidBuiltApp;

/** The folders of an app's folder that go into its app as they are, beside its `manifest.json`. */
const COPIED_FOLDERS = ['schema', 'metadata'];

/** The bytes of the `manifest.json` of `appFolder`. Fails when it has none. */
const requireManifestBytes = (appFolder: string): Effect.Effect<Uint8Array, NoManifest> =>
	Effect.suspend(() => {
		const manifestFile = join(appFolder, 'manifest.json');
		return existsSync(manifestFile) ? Effect.sync(() => new Uint8Array(readFileSync(manifestFile))) : Effect.fail(new NoManifest({ manifestFile }));
	});

/** Whether `path` is `folder` or inside it. */
const isWithin = ({ path, folder }: { readonly path: string; readonly folder: string }): boolean => {
	const fromFolder = relative(folder, path);
	return !fromFolder.startsWith('..') && !isAbsolute(fromFolder);
};

/** Why `outDirectory` may not be written afresh, or `undefined` when it may: the app's folder has a `manifest.json` too, which is why where it is is checked first. */
const reasonOutDirectoryIsRefused = ({ outDirectory, appFolder }: { readonly outDirectory: string; readonly appFolder: string }): OutDirectoryReason | undefined => {
	const isOwnDist = relative(appFolder, outDirectory) === 'dist';
	if (isWithin({ path: appFolder, folder: outDirectory }) || (isWithin({ path: outDirectory, folder: appFolder }) && !isOwnDist)) {
		return 'overlaps the app';
	}
	if (!existsSync(outDirectory)) {
		return undefined;
	}
	if (!statSync(outDirectory).isDirectory()) {
		return 'not a directory';
	}
	return readdirSync(outDirectory).length > 0 && !existsSync(join(outDirectory, 'manifest.json')) ? 'not an app' : undefined;
};

/** Fails unless `outDirectory` may be written afresh: it is not there, is empty, or holds an app, and is outside `appFolder` or its `dist/`. */
const checkWritable = ({ outDirectory, appFolder }: { readonly outDirectory: string; readonly appFolder: string }): Effect.Effect<void, OutDirectoryRefused> =>
	Effect.suspend(() => {
		const reason = reasonOutDirectoryIsRefused({ outDirectory, appFolder });
		return reason === undefined ? Effect.void : Effect.fail(new OutDirectoryRefused({ outDirectory, appFolder, reason }));
	});

/** The app, in memory, by each file's path in it: the manifest, `schema/` and `metadata/` of `appFolder` as they are, and the frontend as `bundle`. */
const readAppFiles = ({ appFolder, manifestBytes, bundle }: { readonly appFolder: string; readonly manifestBytes: Uint8Array; readonly bundle: ViewerBundle }) =>
	Effect.forEach(COPIED_FOLDERS, (folder) => readFolderOfApp({ directory: appFolder, folder })).pipe(
		Effect.map((folders): AppFiles => {
			const encoder = new TextEncoder();
			return new Map([
				['manifest.json', manifestBytes],
				...folders.flat(),
				['frontend/script.js', encoder.encode(bundle.script)],
				...(bundle.styles.trim() === '' ? [] : [['frontend/styles.css', encoder.encode(bundle.styles)] as const]),
			]);
		}),
	);

/** Fails unless `files`, built from `appFolder`, is a valid app. */
const checkApp = ({ files, appFolder }: { readonly files: AppFiles; readonly appFolder: string }): Effect.Effect<void, InvalidBuiltApp> =>
	readApp(files).pipe(
		Effect.asVoid,
		Effect.mapError((failure) => new InvalidBuiltApp({ appFolder, failure })),
	);

/** Writes `files` to `outDirectory`, which it empties first. */
const writeApp = ({ files, outDirectory }: { readonly files: AppFiles; readonly outDirectory: string }): Effect.Effect<void> =>
	Effect.sync(() => {
		rmSync(outDirectory, { recursive: true, force: true });
		for (const [path, bytes] of files) {
			const file = join(outDirectory, ...path.split('/'));
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, bytes);
		}
	});

/** Builds the app in `appFolder` and writes it to `outDirectory`, giving back what it wrote. Fails, having written nothing, when the app is not one yet, does not build or is not valid, or `outDirectory` may not be written afresh. */
export const buildApp = Effect.fnUntraced(function* ({ appFolder, outDirectory }: { readonly appFolder: string; readonly outDirectory: string }) {
	const manifestBytes = yield* requireManifestBytes(appFolder);
	yield* checkWritable({ outDirectory, appFolder });
	const bundle = yield* requireViewerOf(appFolder).pipe(Effect.flatMap(bundleViewer));
	const files = yield* readAppFiles({ appFolder, manifestBytes, bundle });
	yield* checkApp({ files, appFolder });
	yield* writeApp({ files, outDirectory });
	return files;
});

/** A number of bytes as people read it. */
const sizeInWords = (bytes: number): string => {
	if (bytes < 1024) {
		return `${bytes} B`;
	}
	return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

/** What a build says once the app `appName` is written to `outDirectory`: each of its `files` with its size, and how many there are. */
export const builtAppInWords = ({ appName, files, outDirectory }: { readonly appName: string; readonly files: AppFiles; readonly outDirectory: string }): string => {
	const paths = [...files.keys()].sort((one, other) => one.localeCompare(other, 'en', { numeric: true }));
	const width = Math.max(...paths.map((path) => path.length));
	const total = [...files.values()].reduce((sum, bytes) => sum + bytes.byteLength, 0);
	return [
		`${appName} built in ${shownPath(outDirectory)}:`,
		...paths.map((path) => `  ${path.padEnd(width)}  ${sizeInWords(files.get(path)?.byteLength ?? 0)}`),
		`${files.size} files, ${sizeInWords(total)}`,
	].join('\n');
};

/** Why `outDirectory` was refused, in words. */
const reasonInWords = ({ reason, appFolder }: { readonly reason: OutDirectoryReason; readonly appFolder: string }): string => {
	switch (reason) {
		case 'overlaps the app':
			return `cannot be written afresh, which would remove the app's own files: give a directory outside ${shownPath(appFolder)}, or none for its dist/`;
		case 'not a directory':
			return 'is not a directory';
		case 'not an app':
			return 'holds something that is not an app, which writing the app would remove: give another directory with --out';
	}
};

/** Why an app was not built, in words: the file found wrong, and why. */
export const messageOfBuildFailure = (failure: BuildFailure): string => {
	switch (failure._tag) {
		case 'NoManifest':
			return `${shownPath(failure.manifestFile)}: is missing: an app is built once its folder has its manifest.json, laid out as tomaton-app/README.md says`;
		case 'OutDirectoryRefused':
			return `${shownPath(failure.outDirectory)}: ${reasonInWords(failure)}`;
		case 'UnreadableDirectory':
			return `${shownPath(failure.path)}: ${failure.message}`;
		case 'NoViewer':
			return `${shownPath(failure.viewerFile)}: the app has no viewer (fe/view/main.tsx or main.ts)`;
		case 'ViewerDoesNotBuild':
			return `${shownPath(failure.viewerFile)}: the viewer does not build\n${failure.errors.map((line) => `  ${line}`).join('\n')}`;
		case 'InvalidBuiltApp':
			return `${shownPath(failure.appFolder)}: is not a valid app\n${messageOfInvalidApp(failure.failure)}`;
	}
};
