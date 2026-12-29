/** An app as data, and the reading of one of its files as bytes, as text, as JSON and as a form. It is never a folder here, since a Worker has none. */
import { Effect, Schema } from 'effect';
import { ensureNoMistakes, type InvalidApp, invalidFile, mistakesFromIssue } from './failure.ts';
import { APP_LIMITS } from './limits.ts';

/** Every file of an app by its path in the app's folder, with `/` between the folders and none at the start: `schema/main.json`. A folder has no entry. */
export type AppFiles = ReadonlyMap<string, Uint8Array>;

/** One file of an app, by its path. */
export interface FileOfApp {
	readonly files: AppFiles;
	readonly file: string;
}

/** The paths of the files that `place` matches, in the order they sort. */
export const filesMatching = ({ files, place }: { readonly files: AppFiles; readonly place: RegExp }): ReadonlyArray<string> => [...files.keys()].filter((file) => place.test(file)).sort();

/** Gives the bytes of `file`, and refuses an app without it. */
export const requireBytes = ({ files, file }: FileOfApp): Effect.Effect<Uint8Array, InvalidApp> => {
	const bytes = files.get(file);
	return bytes === undefined ? invalidFile({ file, message: 'is missing' }) : Effect.succeed(bytes);
};

const KB = 1024;
const MB = 1024 * KB;

/** A limit in bytes as people read it: `64 KB`, `4 MB`, or the bytes when it is neither. */
export const bytesInWords = (bytes: number): string => {
	if (bytes % MB === 0) {
		return `${bytes / MB} MB`;
	}
	return bytes % KB === 0 ? `${bytes / KB} KB` : `${bytes} bytes`;
};

/** Refuses a `file` that is missing or takes more than `maxBytes`. */
export const checkFileSize = Effect.fn(function* ({ files, file, maxBytes }: FileOfApp & { readonly maxBytes: number }): Effect.fn.Return<void, InvalidApp> {
	const { byteLength } = yield* requireBytes({ files, file });
	if (byteLength > maxBytes) {
		return yield* invalidFile({ file, message: `takes ${byteLength} bytes, and may take at most ${bytesInWords(maxBytes)}` });
	}
});

/** Text in UTF-8, which refuses a byte that is not, and leaves out a byte order mark at the start. */
const utf8 = new TextDecoder('utf-8', { fatal: true });

/** Gives the text of `file`, and refuses one that is missing or not in UTF-8. */
export const readText = Effect.fn(function* ({ files, file }: FileOfApp): Effect.fn.Return<string, InvalidApp> {
	const bytes = yield* requireBytes({ files, file });
	return yield* Effect.try(() => utf8.decode(bytes)).pipe(Effect.catch(() => invalidFile({ file, message: 'is not text in UTF-8' })));
});

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Gives the JSON of `file`, and refuses one that is missing, takes more than any JSON may, or is no JSON in UTF-8. */
export const readJson = Effect.fn(function* ({ files, file }: FileOfApp): Effect.fn.Return<unknown, InvalidApp> {
	yield* checkFileSize({ files, file, maxBytes: APP_LIMITS.json.maxBytes });
	const text = yield* readText({ files, file });
	return yield* Effect.try({ try: (): unknown => JSON.parse(text), catch: messageOf }).pipe(
		Effect.catch((message) => invalidFile({ file, message: `cannot be read as JSON (${message})` })),
	);
});

/** Gives the JSON `given` of `file` as `form` has it, and refuses JSON of another form with everything that is wrong in it. */
export const readForm = <Form>({ file, form, given }: { readonly file: string; readonly form: Schema.Codec<Form, unknown>; readonly given: unknown }): Effect.Effect<Form, InvalidApp> =>
	Schema.decodeUnknownEffect(form, { onExcessProperty: 'error', errors: 'all' })(given).pipe(
		Effect.catchTag('SchemaError', ({ issue }) => ensureNoMistakes({ file, mistakes: mistakesFromIssue(issue) }).pipe(Effect.andThen(Effect.die(issue)))),
	);

/** Reads `file` as JSON, and gives it as `readForm` does. */
export const readJsonOfForm = <Form>({ files, file, form }: FileOfApp & { readonly form: Schema.Codec<Form, unknown> }): Effect.Effect<Form, InvalidApp> =>
	readJson({ files, file }).pipe(Effect.flatMap((given) => readForm({ file, form, given })));
