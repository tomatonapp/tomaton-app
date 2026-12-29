#!/usr/bin/env node
/**
 * Writes the types an app's frontend is written against
 * (`frame/frontend_types.ts`) to `<out file>`, where an app keeps them at
 * `fe/messages.ts`.
 *
 *   tomaton-app-types <dir> <out file>
 *   npm run types -- <dir> <out file>      (in a clone of the package)
 *
 * `<dir>` is a folder that holds an app's files, with its frontend built or not
 * (an app's own folder). Run it after changing the tomaton's view, its info,
 * its action or its default app strings. Exits with 0 when the file was
 * written, 1 when the folder could not be read or is not valid, and 2 when
 * the command was not understood.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Console, Effect } from 'effect';
import { messageOfInvalidApp } from '../app/failure.ts';
import { readFrontendTypes } from '../frame/frontend_types.ts';
import { readTypeSourcesOfDirectory } from './app_directory.ts';

// `npm run` moves to the folder of the package.json; paths are meant from where the command was typed.
const startedIn = process.env.INIT_CWD ?? process.cwd();

const USAGE = 'usage: tomaton-app-types <dir> <out file>';

/** Writes the types of the app in `directory` to `outFile`, and says so; gives back whether it did. */
const writeTypes = ({ directory, outFile }: { readonly directory: string; readonly outFile: string }) =>
	readTypeSourcesOfDirectory(resolve(startedIn, directory)).pipe(
		Effect.flatMap(readFrontendTypes),
		Effect.flatMap((text) => Effect.sync(() => writeFileSync(resolve(startedIn, outFile), text))),
		Effect.andThen(Console.log(`wrote ${outFile}`)),
		Effect.as(true),
		Effect.catchTags({
			UnreadableDirectory: ({ path, message }) => Console.error(`${directory}: cannot be read (${path}: ${message})`).pipe(Effect.as(false)),
			InvalidApp: (failure) => Console.error(`${directory}: invalid\n${messageOfInvalidApp(failure)}`).pipe(Effect.as(false)),
		}),
	);

const main = Effect.gen(function* () {
	const [directory, outFile, ...rest] = process.argv.slice(2);
	if (directory === undefined || outFile === undefined || rest.length > 0) {
		yield* Console.error(USAGE);
		return 2;
	}
	return (yield* writeTypes({ directory, outFile })) ? 0 : 1;
});

process.exit(Effect.runSync(main));
