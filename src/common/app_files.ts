/**
 * An app as data, and the reading of one of its files as text, as JSON
 * and as a form.
 *
 * An app is never a directory here: the site holds the files a form sent
 * it in a Worker, which has no file system, and the command line holds a
 * directory, so only what reads no file serves both.
 */
import { reasonsOf } from '@tomatonapp/tomaton-v1';
import { Effect, Schema } from 'effect';
import { InvalidApp, invalidFile } from './failure.ts';

/**
 * Every file of an app, by its path in the app, with `/` between the
 * folders and no `/` at the start: `schema/agents/0.json`. There is no entry
 * for a folder: a folder is there when a file is in it. Bytes and not text,
 * for the pictures and for the sizes.
 */
export type AppFiles = ReadonlyMap<string, Uint8Array>;

/** The paths of the files whose path `place` sessions, in the order they sort: every file of one type (`/^metadata\/images\/.../`). */
export const filesMatching = ({ files, place }: { readonly files: AppFiles; readonly place: RegExp }): ReadonlyArray<string> => [...files.keys()].filter((file) => place.test(file)).sort();

/** The bytes of `file`. Fails when the app has no such file. */
export const requireBytes = ({ files, file }: { readonly files: AppFiles; readonly file: string }): Effect.Effect<Uint8Array, InvalidApp> => {
	const bytes = files.get(file);
	return bytes === undefined ? invalidFile({ file, message: 'is missing' }) : Effect.succeed(bytes);
};

/** Text in UTF-8, which refuses a byte that is not; a byte order mark at the start is left out. */
const utf8 = new TextDecoder('utf-8', { fatal: true });

/** The text of `file`. Fails when it is missing, or is not text in UTF-8. */
export const readText = Effect.fnUntraced(function* ({ files, file }: { readonly files: AppFiles; readonly file: string }) {
	const bytes = yield* requireBytes({ files, file });
	return yield* Effect.try({ try: () => utf8.decode(bytes), catch: () => new InvalidApp({ file, reasons: [{ path: '', message: 'is not text in UTF-8' }] }) });
});

/** The JSON of `file`. Fails when it is missing, or cannot be read as JSON. */
export const readJson = Effect.fnUntraced(function* ({ files, file }: { readonly files: AppFiles; readonly file: string }) {
	const text = yield* readText({ files, file });
	return yield* Effect.try({
		try: (): unknown => JSON.parse(text),
		catch: (error) => new InvalidApp({ file, reasons: [{ path: '', message: `cannot be read as JSON (${error instanceof Error ? error.message : String(error)})` }] }),
	});
});

/** `value`, read from `file`, decoded with `schema`. Fails with everything the schema finds wrong with it, each where it is in the file. */
export const decodeFile = <S extends Schema.ConstraintDecoder<unknown>>({
	schema,
	value,
	file,
}: {
	readonly schema: S;
	readonly value: unknown;
	readonly file: string;
}): Effect.Effect<S['Type'], InvalidApp> =>
	Schema.decodeUnknownEffect(schema, { onExcessProperty: 'error', errors: 'all' })(value).pipe(Effect.mapError((error) => new InvalidApp({ file, reasons: reasonsOf({ issue: error.issue }) })));

/** The JSON of `file`, decoded with `schema`. Fails when it is missing, is not JSON, or does not have the form `schema` describes. */
export const readJsonFile = <S extends Schema.ConstraintDecoder<unknown>>({
	files,
	file,
	schema,
}: {
	readonly files: AppFiles;
	readonly file: string;
	readonly schema: S;
}): Effect.Effect<S['Type'], InvalidApp> => readJson({ files, file }).pipe(Effect.flatMap((value) => decodeFile({ schema, value, file })));

/** How many bytes `file` takes. Fails when the app has no such file. */
export const byteSizeOf = ({ files, file }: { readonly files: AppFiles; readonly file: string }): Effect.Effect<number, InvalidApp> =>
	requireBytes({ files, file }).pipe(Effect.map((bytes) => bytes.byteLength));

const KB = 1024;
const MB = 1024 * 1024;

/** A limit in bytes as people read it: `64 KB`, `4 MB`, or the bytes when it is neither. */
export const bytesInWords = (bytes: number): string => {
	if (bytes % MB === 0) {
		return `${bytes / MB} MB`;
	}
	return bytes % KB === 0 ? `${bytes / KB} KB` : `${bytes} bytes`;
};

/** Fails unless `file` is in the app and takes at most `maxBytes`. */
export const checkFileSize = Effect.fnUntraced(function* ({ files, file, maxBytes }: { readonly files: AppFiles; readonly file: string; readonly maxBytes: number }) {
	const bytes = yield* byteSizeOf({ files, file });
	if (bytes > maxBytes) {
		return yield* invalidFile({ file, message: `takes ${bytes} bytes, and may take at most ${bytesInWords(maxBytes)}` });
	}
});
