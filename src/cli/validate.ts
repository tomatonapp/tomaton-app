#!/usr/bin/env node
/**
 * Checks apps from the command line with `readApp`, each a directory
 * that holds an app's files as the package's `README.md` lays them out.
 *
 *   tomaton-app-validate <dir>...
 *   npm run validate -- <dir>...      (in a clone of the package)
 *
 * Prints, for each, that it is valid with what it holds, or the file found
 * wrong and why. Exits with 0 when every app is valid, 1 otherwise, and
 * 2 when the command was not understood.
 */
import { resolve } from 'node:path';
import { Console, Effect } from 'effect';
import { countedInWords } from '../common/failure.ts';
import { messageOfInvalidApp, readApp, type ValidApp } from '../index.ts';
import { readAppDirectory } from './app_directory.ts';

// `npm run` moves to the folder of the package.json; paths are meant from where the command was typed.
const startedIn = process.env.INIT_CWD ?? process.cwd();

/** What a valid app holds, in one line: its agents, the locales it has, and their directories. */
const summaryOf = ({ manifest, agents, directories }: ValidApp): string => {
	const locales = Object.keys(manifest.localeDirectories).sort();
	const agentCount = countedInWords({ count: agents.length, noun: 'agent' });
	const localeCount = countedInWords({ count: locales.length, noun: 'locale' });
	const directoryCount = countedInWords({ count: directories.size, noun: 'locale directory', plural: 'locale directories' });
	return `${agentCount}, ${localeCount} (${locales.join(', ')}) in ${directoryCount} (${[...directories.keys()].join(', ')})`;
};

/** Checks the app in `directory`, says what it found, and gives back whether it is valid. */
const checkDirectory = (directory: string) =>
	readAppDirectory(resolve(startedIn, directory)).pipe(
		Effect.flatMap(readApp),
		Effect.flatMap((valid) => Console.log(`${directory}: valid, ${summaryOf(valid)}`)),
		Effect.as(true),
		Effect.catchTags({
			UnreadableDirectory: ({ path, message }) => Console.error(`${directory}: cannot be read (${path}: ${message})`).pipe(Effect.as(false)),
			InvalidApp: (failure) => Console.error(`${directory}: invalid\n${messageOfInvalidApp(failure)}`).pipe(Effect.as(false)),
		}),
	);

const main = Effect.gen(function* () {
	const directories = process.argv.slice(2);
	if (directories.length === 0) {
		yield* Console.error('usage: tomaton-app-validate <dir>...');
		return 2;
	}
	const valid = yield* Effect.forEach(directories, checkDirectory);
	return valid.every(Boolean) ? 0 : 1;
});

process.exit(Effect.runSync(main));
