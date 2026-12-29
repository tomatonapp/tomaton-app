#!/usr/bin/env node
/**
 * Checks apps, each a folder as it is uploaded: `npm run validate -- <app dir>...`.
 *
 * Says of each that it is valid, or the file found wrong and its mistakes.
 * Exits with 0 when every app is valid, with 1 when one is not, and with 2 when
 * it is given no folder.
 */
import { resolve } from 'node:path';
import { Console, Effect } from 'effect';
import { messageOfInvalidApp } from '../app/failure.ts';
import { validateApp } from '../validate_app.ts';
import { readAppDirectory } from './app_directory.ts';

/** Where the command was typed: `npm run` moves to the folder of the package.json. */
const STARTED_IN = process.env.INIT_CWD ?? process.cwd();

/** Gives whether the app in `directory` is valid, once it was told, with what is wrong when it is not. */
const tellWhetherValid = (directory: string): Effect.Effect<boolean> =>
	readAppDirectory(resolve(STARTED_IN, directory)).pipe(
		Effect.flatMap(validateApp),
		Effect.andThen(Console.log(`${directory}: valid`)),
		Effect.as(true),
		Effect.catchTags({
			UnreadableDirectory: ({ path, message }) => Console.error(`${directory}: cannot be read (${path}: ${message})`).pipe(Effect.as(false)),
			InvalidApp: (failure) => Console.error(`${directory}: invalid\n${messageOfInvalidApp(failure)}`).pipe(Effect.as(false)),
		}),
	);

const main = Effect.gen(function* () {
	const directories = process.argv.slice(2);
	if (directories.length === 0) {
		yield* Console.error('usage: npm run validate -- <app dir>...');
		return 2;
	}
	const valid = yield* Effect.forEach(directories, tellWhetherValid);
	return valid.every(Boolean) ? 0 : 1;
});

process.exitCode = Effect.runSync(main);
