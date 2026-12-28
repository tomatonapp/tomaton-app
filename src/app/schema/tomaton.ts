/**
 * The validator of `schema/tomaton.json`, the tomaton. It is checked with
 * `readTomaton`, the tomaton format's own check, and what that refuses is passed
 * on as a failure of this file.
 */
import { readTomaton } from '@tomatonapp/tomaton-v1';
import { Effect } from 'effect';
import { InvalidApp } from '../../common/failure.ts';
import { type AppFiles, readJson } from '../../common/app_files.ts';

export const TOMATON_FILE = 'schema/tomaton.json';

/** The tomaton, checked. Fails when it is missing or not JSON, or with what `readTomaton` refuses, as a failure of its file. */
export const readTomatonFile = Effect.fnUntraced(function* (files: AppFiles) {
	const input = yield* readJson({ files, file: TOMATON_FILE });
	return yield* readTomaton(input).pipe(Effect.mapError(({ reasons }) => new InvalidApp({ file: TOMATON_FILE, reasons })));
});
