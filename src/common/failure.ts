/**
 * Why an app is refused. As in `@tomatonapp/tomaton-v1`, an error stops the check
 * where it is found, so an app is refused for the first file found wrong.
 */
import { InvalidReason } from '@tomatonapp/tomaton-v1';
import { Effect, Schema } from 'effect';

/**
 * The file `file` of an app is wrong, for `reasons`: one reason, except
 * when a schema refused a value, since a schema says everything wrong with
 * that value at once. `file` is its path in the app
 * (`schema/agents/2.json`), a folder's path ending in `/` (`metadata/en/`), or
 * `WHOLE_APP`. `path` of a reason says where inside the file, and is
 * empty when the reason is about the file as a whole.
 */
export class InvalidApp extends Schema.TaggedError<InvalidApp>()('InvalidApp', { file: Schema.String, reasons: Schema.Array(InvalidReason) }) {}

/** The `file` of an `InvalidApp` that is about the app as a whole, such as its size. */
export const WHOLE_APP = '';

/** Stops the check: the file `file` is wrong as a whole, for this reason. */
export const invalidFile = ({ file, message }: { readonly file: string; readonly message: string }): Effect.Effect<never, InvalidApp> =>
	Effect.fail(new InvalidApp({ file, reasons: [{ path: '', message }] }));

/** Stops the check: the value at `path` inside the file `file` is wrong, for this reason. */
export const invalidAt = ({ file, path, message }: { readonly file: string; readonly path: string; readonly message: string }): Effect.Effect<never, InvalidApp> =>
	Effect.fail(new InvalidApp({ file, reasons: [{ path, message }] }));

/** A number of things in words, for a message: `1 name`, `3 names`. `plural` is the noun for more than one, when it is not the noun with an `s`. */
export const countedInWords = ({ count, noun, plural = `${noun}s` }: { readonly count: number; readonly noun: string; readonly plural?: string }): string =>
	`${count} ${count === 1 ? noun : plural}`;

/** One reason as a line: where in the file, when it is not the file as a whole, and what is wrong there. */
const reasonLineOf = ({ path, message }: InvalidReason): string => (path === '' ? message : `${path}: ${message}`);

/** What is wrong with an app, in words: the file and its one reason on one line, or the file and then each of its reasons on a line of its own, indented. */
export const messageOfInvalidApp = ({ file, reasons }: InvalidApp): string => {
	const where = file === WHOLE_APP ? 'the app' : file;
	const [only, ...others] = reasons;
	if (only !== undefined && others.length === 0) {
		return `${where}: ${reasonLineOf(only)}`;
	}
	return [`${where}:`, ...reasons.map((reason) => `  ${reasonLineOf(reason)}`)].join('\n');
};
