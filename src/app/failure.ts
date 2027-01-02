import { Array as Arr, Effect, Schema, SchemaIssue } from 'effect';

/** One thing that is wrong in a file of an app, and where in it, such as `states.start.next`. An empty `path` is the whole file. */
export const Mistake = Schema.Struct({ path: Schema.String, message: Schema.String });
export type Mistake = typeof Mistake.Type;

/**
 * A file of an app is not valid, with everything one check found wrong in it.
 * `file` is its path in the app's folder, such as `schema/init.json`, a
 * folder's path ending in `/`, such as `metadata/en/`, or `WHOLE_APP`.
 */
export class InvalidApp extends Schema.TaggedError<InvalidApp>()('InvalidApp', { file: Schema.String, mistakes: Schema.NonEmptyArray(Mistake) }) {}

/** The `file` of an `InvalidApp` that is about the app as a whole, such as its size. */
export const WHOLE_APP = '';

/** Refuses `file` when a check found mistakes in it. */
export const ensureNoMistakes = ({ file, mistakes }: { readonly file: string; readonly mistakes: ReadonlyArray<Mistake> }): Effect.Effect<void, InvalidApp> =>
	Arr.isReadonlyArrayNonEmpty(mistakes) ? Effect.fail(new InvalidApp({ file, mistakes })) : Effect.void;

/** Refuses `file` for what is at `path` in it. */
export const invalidAt = ({ file, path, message }: { readonly file: string; readonly path: string; readonly message: string }): Effect.Effect<never, InvalidApp> =>
	Effect.fail(new InvalidApp({ file, mistakes: [{ path, message }] }));

/** Refuses `file` as a whole. */
export const invalidFile = ({ file, message }: { readonly file: string; readonly message: string }): Effect.Effect<never, InvalidApp> => invalidAt({ file, path: '', message });

const formatIssue = SchemaIssue.makeFormatterStandardSchemaV1();

/** What a schema found wrong with the JSON of a file. */
export const mistakesFromIssue = (issue: SchemaIssue.Issue): ReadonlyArray<Mistake> =>
	formatIssue(issue).issues.map(({ path = [], message }) => ({
		path: path.map((step) => String(typeof step === 'object' ? step.key : step)).join('.'),
		message,
	}));

const mistakeInWords = ({ path, message }: Mistake): string => (path === '' ? message : `${path}: ${message}`);

/** What is wrong with an app, in words for a person: the file and its one mistake on a line, or the file and then each mistake on a line of its own. */
export const messageOfInvalidApp = ({ file, mistakes: [first, ...others] }: InvalidApp): string => {
	const where = file === WHOLE_APP ? 'the app' : file;
	return others.length === 0 ? `${where}: ${mistakeInWords(first)}` : [`${where}:`, ...[first, ...others].map((mistake) => `  ${mistakeInWords(mistake)}`)].join('\n');
};

/** A number of things in words, for a message: `1 name`, `3 names`. */
export const countedInWords = ({ count, noun }: { readonly count: number; readonly noun: string }): string => `${count} ${count === 1 ? noun : `${noun}s`}`;
