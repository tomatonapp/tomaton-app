/**
 * `metadata/<directory>/app-strings.json`: the app's own words, which its
 * frontend shows.
 *
 * Its keys and how deep it goes are the app's own business: it is an object of
 * texts, and of lists and objects of them. Another locale directory's file is
 * whole and of the shape of the default's, since an object has no one way to be
 * joined with another.
 */
import { Effect, Predicate } from 'effect';
import { type AppFiles, checkFileSize, type FileOfApp, readJson } from '../../app/app_files.ts';
import { countedInWords, type InvalidApp, invalidAt, invalidFile } from '../../app/failure.ts';
import { APP_LIMITS } from '../../app/limits.ts';
import { localeDirectoryFilePattern, type Manifest } from '../../manifest/manifest.ts';

/** Where the app strings of a locale directory are, with the directory's name. */
export const APP_STRINGS_FILE = localeDirectoryFilePattern('app-strings.json');

export const appStringsFileOf = (directory: string): string => `metadata/${directory}/app-strings.json`;

/** A value of the app strings: a text, or a list or an object of them. */
export type AppText = string | ReadonlyArray<AppText> | AppStrings;

/** The app strings of one locale directory: an object of texts. */
export interface AppStrings {
	readonly [key: string]: AppText;
}

/** What a value of the app strings is, in a word a message can use. */
type Kind = 'a text' | 'a list' | 'an object' | 'neither a text, a list nor an object';

const kindOf = (value: unknown): Kind => {
	if (typeof value === 'string') {
		return 'a text';
	}
	if (Array.isArray(value)) {
		return 'a list';
	}
	return Predicate.isObject(value) ? 'an object' : 'neither a text, a list nor an object';
};

/** Whether a value of the app strings is a list. `Array.isArray` alone does not tell TypeScript that a value that is not one is an object. */
const isTextList = (text: Exclude<AppText, string>): text is ReadonlyArray<AppText> => Array.isArray(text);

/** Where a value is in the app strings: the keys and indices on the way to it, joined with dots. */
const pathWith = ({ path, segment }: { readonly path: string; readonly segment: string | number }): string => (path === '' ? String(segment) : `${path}.${segment}`);

/** Each value inside a list or an object, with its index or its key. */
const partsOf = <T>(value: ReadonlyArray<T> | Readonly<Record<string, T>>): ReadonlyArray<{ readonly segment: string | number; readonly part: T }> =>
	(Array.isArray(value) ? value.map((part: T, segment) => [segment, part] as const) : Object.entries(value)).map(([segment, part]) => ({ segment, part }));

/** Refuses a `value`, at `path` in `file`, that is no text and no list or object of texts, or goes too deep. */
const checkAppText = Effect.fn(function* ({ file, value, path, depth }: { readonly file: string; readonly value: unknown; readonly path: string; readonly depth: number }): Effect.fn.Return<void, InvalidApp> {
	const kind = kindOf(value);
	if (kind === 'a text') {
		return;
	}
	if (kind === 'neither a text, a list nor an object') {
		return yield* invalidAt({ file, path, message: 'is not a text: app strings hold texts, and lists and objects of them' });
	}
	if (depth >= APP_LIMITS.appStrings.maxDepth) {
		return yield* invalidAt({ file, path, message: `is more than ${APP_LIMITS.appStrings.maxDepth} levels deep` });
	}
	for (const { segment, part } of partsOf(value as ReadonlyArray<unknown> | Record<string, unknown>)) {
		yield* checkAppText({ file, value: part, path: pathWith({ path, segment }), depth: depth + 1 });
	}
});

/** Refuses an object `value` that has not exactly the keys of `model`. */
const checkSameKeys = ({ file, value, model, path }: { readonly file: string; readonly value: Readonly<Record<string, unknown>>; readonly model: AppStrings; readonly path: string }): Effect.Effect<void, InvalidApp> => {
	const missing = Object.keys(model).find((key) => !Object.hasOwn(value, key));
	if (missing !== undefined) {
		return invalidAt({ file, path: pathWith({ path, segment: missing }), message: "is missing: the default locale directory's app strings have it, and every locale directory's have the same keys" });
	}
	const extra = Object.keys(value).find((key) => !Object.hasOwn(model, key));
	return extra === undefined ? Effect.void : invalidAt({ file, path: pathWith({ path, segment: extra }), message: "is not in the default locale directory's app strings, and every locale directory's have the same keys" });
};

const checkSameLength = ({ file, value, model, path }: { readonly file: string; readonly value: ReadonlyArray<unknown>; readonly model: ReadonlyArray<AppText>; readonly path: string }): Effect.Effect<void, InvalidApp> =>
	value.length === model.length ? Effect.void : invalidAt({ file, path, message: `has ${countedInWords({ count: value.length, noun: 'item' })}, and ${model.length} in the default locale directory's app strings` });

/** Refuses a `value`, at `path` in `file`, that has not the shape of `model`, the value at the same place in the default locale directory's app strings. `model` was checked already, so `value` goes no deeper than it. */
const checkSameShape = Effect.fn(function* ({ file, value, model, path }: { readonly file: string; readonly value: unknown; readonly model: AppText; readonly path: string }): Effect.fn.Return<void, InvalidApp> {
	const kind = kindOf(value);
	const modelKind = kindOf(model);
	if (kind !== modelKind) {
		return yield* invalidAt({ file, path, message: `is ${kind}, and ${modelKind} in the default locale directory's app strings` });
	}
	if (typeof model === 'string') {
		return;
	}
	if (isTextList(model)) {
		yield* checkSameLength({ file, value: value as ReadonlyArray<unknown>, model, path });
	} else {
		yield* checkSameKeys({ file, value: value as Record<string, unknown>, model, path });
	}
	const parts = value as Readonly<Record<string | number, unknown>>;
	for (const { segment, part } of partsOf<AppText>(model)) {
		yield* checkSameShape({ file, value: parts[segment], model: part, path: pathWith({ path, segment }) });
	}
});

const readAppStringsObject = Effect.fn(function* ({ files, file }: FileOfApp): Effect.fn.Return<object, InvalidApp> {
	yield* checkFileSize({ files, file, maxBytes: APP_LIMITS.appStrings.maxBytes });
	const value = yield* readJson({ files, file });
	if (!Predicate.isObject(value)) {
		return yield* invalidFile({ file, message: 'must be a JSON object' });
	}
	return value;
});

/** Gives the default locale directory's app strings, or `undefined` for an app with no words of its own, and refuses wrong ones. */
export const readDefaultAppStrings = Effect.fn(function* ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.fn.Return<AppStrings | undefined, InvalidApp> {
	const file = appStringsFileOf(manifest.defaultLocaleDirectory);
	if (!files.has(file)) {
		return undefined;
	}
	const value = yield* readAppStringsObject({ files, file });
	yield* checkAppText({ file, value, path: '', depth: 0 });
	return value as AppStrings;
});

/** Refuses app strings of `directory`, which is not the default and may have none, that have not the shape of `defaultAppStrings`. */
export const checkOtherAppStrings = Effect.fn(function* ({ files, directory, defaultAppStrings }: {
	readonly files: AppFiles;
	readonly directory: string;
	readonly defaultAppStrings: AppStrings | undefined;
}): Effect.fn.Return<void, InvalidApp> {
	const file = appStringsFileOf(directory);
	if (!files.has(file)) {
		return;
	}
	if (defaultAppStrings === undefined) {
		return yield* invalidFile({ file, message: 'has nothing to translate: the default locale directory has no app strings, so no locale directory has any' });
	}
	const value = yield* readAppStringsObject({ files, file });
	yield* checkSameShape({ file, value, model: defaultAppStrings, path: '' });
});
