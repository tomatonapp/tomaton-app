#!/usr/bin/env node
/**
 * Builds an app (`buildApp`) and writes it to `dist/` in the app's folder,
 * or to the directory `--out` names, from where the command was typed.
 *
 *   tomaton-app-build <app name or folder> [--out <dir>]
 *
 * The app is given by its folder, or by its name under `tomaton-apps/` or
 * `example-apps/` of the folder it runs in (`requireAppFolder`). Ends with 0
 * when the app is written, 1 when it cannot be found, is not a valid app or
 * its frontend does not build, and 2 when the command was not understood.
 */
import { basename, join, resolve } from 'node:path';
import { Console, Data, Effect } from 'effect';
import { APPS_FOLDERS, type AppFolderFailure, messageOfAppFolderFailure, requireAppFolder } from './app_folder.ts';
import { type BuildFailure, buildApp, builtAppInWords, messageOfBuildFailure } from './build_app.ts';

const USAGE = 'usage: tomaton-app-build <app name or folder> [--out <dir>]';

// `npm run` moves to the folder of the package.json; paths are meant from where the command was typed.
const startedIn = process.env.INIT_CWD ?? process.cwd();

/** What was typed after the command was not understood, for `reason`. */
class NotUnderstood extends Data.TaggedError('NotUnderstood')<{ readonly reason: string }> {}

/** What was typed after the command: the app, and the directory to write it to, when one was given. */
const readArguments = Effect.fnUntraced(function* (words: ReadonlyArray<string>) {
	let givenApp: string | undefined;
	let outDirectory: string | undefined;
	for (let index = 0; index < words.length; index++) {
		const word = words[index] ?? '';
		if (word === '--out') {
			const written = words[++index];
			if (written === undefined || written === '' || written.startsWith('--')) {
				return yield* new NotUnderstood({ reason: '--out needs the name of a directory' });
			}
			outDirectory = resolve(startedIn, written);
		} else if (word.startsWith('--')) {
			return yield* new NotUnderstood({ reason: `there is no option ${word}` });
		} else if (givenApp === undefined) {
			givenApp = word;
		} else {
			return yield* new NotUnderstood({ reason: `give one app, not also "${word}"` });
		}
	}
	if (givenApp === undefined) {
		return yield* new NotUnderstood({ reason: 'give the name of an app, or its folder' });
	}
	return { givenApp, outDirectory };
});

/** What the command says when it stops, and the code it ends with. */
const endingOf = (failure: NotUnderstood | AppFolderFailure | BuildFailure): { readonly message: string; readonly code: number } => {
	switch (failure._tag) {
		case 'NotUnderstood':
			return { message: `${failure.reason}\n${USAGE}`, code: 2 };
		case 'NoSuchFolder':
		case 'NoAppCalled':
		case 'SeveralAppsCalled':
			return { message: messageOfAppFolderFailure(failure), code: 1 };
		default:
			return { message: messageOfBuildFailure(failure), code: 1 };
	}
};

const main = Effect.gen(function* () {
	const { givenApp, outDirectory } = yield* readArguments(process.argv.slice(2));
	const appFolder = yield* requireAppFolder({ given: givenApp, startedIn, appsFolders: APPS_FOLDERS });
	const directory = outDirectory ?? join(appFolder, 'dist');
	const files = yield* buildApp({ appFolder, outDirectory: directory });
	yield* Console.log(builtAppInWords({ appName: basename(appFolder), files, outDirectory: directory }));
	return 0;
}).pipe(
	Effect.catch((failure) => {
		const { message, code } = endingOf(failure);
		return Console.error(message).pipe(Effect.as(code));
	}),
);

process.exit(await Effect.runPromise(main));
