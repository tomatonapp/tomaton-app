#!/usr/bin/env node
/**
 * Type-checks apps, each with the `tsconfig.json` of its own folder, which
 * covers its builders, its viewer and its tests: the apps given, by their
 * folders or their names under `tomaton-apps/` or `example-apps/` of the
 * folder it runs in (`requireAppFolder`), or else every folder under those two
 * that has a `tsconfig.json`.
 *
 *   tomaton-app-typecheck [<app name or folder>...]
 *
 * Ends with 0 when every one passes, 1 when one does not or cannot be found,
 * and 2 when the command was not understood.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { Console, Data, Effect } from 'effect';
import { APPS_FOLDERS, type AppFolderFailure, messageOfAppFolderFailure, requireAppFolder, shownPath } from './app_folder.ts';

const USAGE = 'usage: tomaton-app-typecheck [<app name or folder>...]';

// `npm run` moves to the folder of the package.json; paths are meant from where the command was typed.
const startedIn = process.env.INIT_CWD ?? process.cwd();

/** TypeScript's compiler, as this package has it. */
const TSC_FILE = createRequire(import.meta.url).resolve('typescript/bin/tsc');

const TSCONFIG_FILE = 'tsconfig.json';

/** The app's folder `appFolder` has no `tsconfig.json` to be type-checked with. */
class NoTsconfig extends Data.TaggedError('NoTsconfig')<{ readonly appFolder: string }> {}

/** Every folder under `directory` that has a `tsconfig.json` of its own, in the order of their names; none when there is no such directory. */
const foldersWithTsconfigIn = (directory: string): ReadonlyArray<string> => {
	if (!existsSync(directory)) {
		return [];
	}
	return readdirSync(directory, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules')
		.sort((left, right) => left.name.localeCompare(right.name))
		.flatMap((entry) => {
			const folder = join(directory, entry.name);
			return existsSync(join(folder, TSCONFIG_FILE)) ? [folder] : foldersWithTsconfigIn(folder);
		});
};

/** The folder of the app `given`, which must have a `tsconfig.json`. */
const requireFolderToCheck = (given: string): Effect.Effect<string, AppFolderFailure | NoTsconfig> =>
	requireAppFolder({ given, startedIn, appsFolders: APPS_FOLDERS }).pipe(
		Effect.flatMap((appFolder) => (existsSync(join(appFolder, TSCONFIG_FILE)) ? Effect.succeed(appFolder) : Effect.fail(new NoTsconfig({ appFolder })))),
	);

/** Type-checks `folder` with its `tsconfig.json`, TypeScript printing what it finds, and says when it fails; gives back whether it passed. */
const typecheckFolder = (folder: string): Effect.Effect<boolean> =>
	Effect.sync(() => spawnSync(process.execPath, [TSC_FILE, '-p', folder], { stdio: 'inherit' }).status === 0).pipe(
		Effect.tap((hasPassed) => (hasPassed ? Effect.void : Console.error(`${shownPath(folder)}: type-check failed`))),
	);

/** Why a folder was not type-checked, in words. */
const messageOfFailure = (failure: AppFolderFailure | NoTsconfig): string =>
	failure._tag === 'NoTsconfig' ? `${shownPath(failure.appFolder)}: has no ${TSCONFIG_FILE} to be type-checked with` : messageOfAppFolderFailure(failure);

const main = Effect.gen(function* () {
	const given = process.argv.slice(2);
	const option = given.find((word) => word.startsWith('--'));
	if (option !== undefined) {
		yield* Console.error(`there is no option ${option}\n${USAGE}`);
		return 2;
	}
	const folders = given.length === 0 ? APPS_FOLDERS.flatMap(foldersWithTsconfigIn) : yield* Effect.forEach(given, requireFolderToCheck);
	const passed = yield* Effect.forEach(folders, typecheckFolder);
	return passed.every(Boolean) ? 0 : 1;
}).pipe(Effect.catch((failure) => Console.error(messageOfFailure(failure)).pipe(Effect.as(1))));

process.exit(Effect.runSync(main));
