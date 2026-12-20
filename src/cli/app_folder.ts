/**
 * An app's folder, found from what a command was given: the folder itself,
 * or the name of an app filed under `tomaton-apps/`; and a path as a command
 * prints it. It is the entry `@tomatonapp/tomaton-app/app-folder`.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { Data, Effect } from 'effect';

/** Where the apps are found by name: `tomaton-apps/` of the folder a command runs in, which `npm run` makes the folder of the `package.json` it runs from, the root of the repository the apps are in. */
export const APPS_FOLDER = join(process.cwd(), 'tomaton-apps');

/** What was given is written as a path, and no folder is there. */
export class NoSuchFolder extends Data.TaggedError('NoSuchFolder')<{ readonly folder: string }> {}

/** No app filed under the apps' folder is called `appName`. */
export class NoAppCalled extends Data.TaggedError('NoAppCalled')<{ readonly appName: string }> {}

/** Several apps filed under the apps' folder are called `appName`: `folders` are theirs. */
export class SeveralAppsCalled extends Data.TaggedError('SeveralAppsCalled')<{ readonly appName: string; readonly folders: ReadonlyArray<string> }> {}

export type AppFolderFailure = NoSuchFolder | NoAppCalled | SeveralAppsCalled;

/** A file's path as a command prints it: from the folder the command runs in when it is there (`.` for that folder), and whole when it is not. */
export const shownPath = (file: string): string => {
	const fromHere = relative(process.cwd(), file);
	if (fromHere.startsWith('..') || isAbsolute(fromHere)) {
		return file;
	}
	return fromHere === '' ? '.' : fromHere;
};

const isFolder = (path: string): boolean => existsSync(path) && statSync(path).isDirectory();

/** Whether `given` has a separator in it, and so is a path and never the name of an app. */
const isWrittenAsPath = (given: string): boolean => given.includes('/') || given.includes(sep);

/**
 * The folders of the apps called `appName` in `directory` or under it: an app
 * is a folder with a `schema/tomaton.json`, and its name is the folder's own.
 * An app's folder is not searched for more apps, nor a folder whose name
 * starts with a dot.
 */
const appFoldersNamed = ({ appName, directory }: { readonly appName: string; readonly directory: string }): ReadonlyArray<string> => {
	if (existsSync(join(directory, 'schema', 'tomaton.json'))) {
		return basename(directory) === appName ? [directory] : [];
	}
	return readdirSync(directory, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
		.flatMap((entry) => appFoldersNamed({ appName, directory: join(directory, entry.name) }));
};

/** The folder of the one app called `appName` under `appsFolder`. Fails when there are several, or none. */
const requireAppNamed = ({ appName, appsFolder }: { readonly appName: string; readonly appsFolder: string }): Effect.Effect<string, NoAppCalled | SeveralAppsCalled> =>
	Effect.suspend((): Effect.Effect<string, NoAppCalled | SeveralAppsCalled> => {
		const folders = isFolder(appsFolder) ? appFoldersNamed({ appName, directory: appsFolder }) : [];
		const [only, ...others] = folders;
		if (only === undefined) {
			return Effect.fail(new NoAppCalled({ appName }));
		}
		return others.length === 0 ? Effect.succeed(only) : Effect.fail(new SeveralAppsCalled({ appName, folders }));
	});

/**
 * The folder of the app `given`, so that an app is served and built wherever
 * it is kept: a folder there is from `startedIn`, where the command was typed,
 * or else the name of an app filed under `appsFolder`. Fails when `given` is
 * written as a path and no folder is there, and when no app, or several, has
 * the name.
 */
export const requireAppFolder = ({ given, startedIn, appsFolder }: { readonly given: string; readonly startedIn: string; readonly appsFolder: string }): Effect.Effect<string, AppFolderFailure> =>
	Effect.suspend((): Effect.Effect<string, AppFolderFailure> => {
		const folder = resolve(startedIn, given);
		if (isFolder(folder)) {
			return Effect.succeed(folder);
		}
		return isWrittenAsPath(given) ? Effect.fail(new NoSuchFolder({ folder })) : requireAppNamed({ appName: given, appsFolder });
	});

/** Why an app's folder was not found, in words. */
export const messageOfAppFolderFailure = (failure: AppFolderFailure): string => {
	switch (failure._tag) {
		case 'NoSuchFolder':
			return `${shownPath(failure.folder)}: there is no such folder`;
		case 'NoAppCalled':
			return `there is no app called "${failure.appName}"`;
		case 'SeveralAppsCalled':
			return `several apps are called "${failure.appName}":\n${failure.folders.map((folder) => `  ${shownPath(folder)}`).join('\n')}`;
	}
};
