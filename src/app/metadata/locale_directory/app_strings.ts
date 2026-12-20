/**
 * The validator of `metadata/<directory>/app-strings.json`: the app's own
 * words, which its frontend shows (captions, panel, UX). The site does not
 * read them: it hands the frame the object of the person's locale directory
 * as it was written.
 *
 * Its keys and how deep it goes are the app's own business, so the file
 * has no form of its own: it is an object whose values are texts, and lists
 * and objects of them. The file of the default locale directory is the form
 * of the others. The site puts nothing together, since an object has no one
 * way to be joined with another, so another locale directory's file is
 * whole, of the same shape as the default locale directory's. What a text
 * holds besides words (a place for a value, such as `{actor}`) is the
 * frontend's own.
 */
import { Effect, Predicate } from 'effect';
import { countedInWords, type InvalidApp, invalidAt, invalidFile } from '../../../common/failure.ts';
import { checkFileSize, type AppFiles, readJson } from '../../../common/app_files.ts';
import { localeDirectoryFilePattern, type Manifest } from '../../manifest.ts';
import { APP_LIMITS } from '../../../limits.ts';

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

/** Fails unless `value`, at `path` in `file`, is a text, or a list or an object of texts, at most `APP_LIMITS.appStrings.maxDepth` deep. */
const checkAppText = Effect.fnUntraced(function* ({ file, value, path, depth }: { readonly file: string; readonly value: unknown; readonly path: string; readonly depth: number }): Effect.fn.Return<void, InvalidApp> {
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

/** Fails unless the object `value` has exactly the keys of `model`, naming the first key one has and the other has not. */
const checkSameKeys = ({ file, value, model, path }: { readonly file: string; readonly value: Readonly<Record<string, unknown>>; readonly model: AppStrings; readonly path: string }) => {
	const missing = Object.keys(model).find((key) => !Object.hasOwn(value, key));
	if (missing !== undefined) {
		return invalidAt({ file, path: pathWith({ path, segment: missing }), message: "is missing: the default locale directory's app strings have it, and every locale directory's have the same keys" });
	}
	const extra = Object.keys(value).find((key) => !Object.hasOwn(model, key));
	return extra === undefined ? Effect.void : invalidAt({ file, path: pathWith({ path, segment: extra }), message: "is not in the default locale directory's app strings, and every locale directory's have the same keys" });
};

/** Fails unless the list `value` has as many items as `model`. */
const checkSameLength = ({ file, value, model, path }: { readonly file: string; readonly value: ReadonlyArray<unknown>; readonly model: ReadonlyArray<AppText>; readonly path: string }) =>
	value.length === model.length ? Effect.void : invalidAt({ file, path, message: `has ${countedInWords({ count: value.length, noun: 'item' })}, and ${model.length} in the default locale directory's app strings` });

/**
 * Fails unless `value`, at `path` in `file`, has the shape of `model`, the
 * value at the same place in the default locale directory's app strings: a text
 * where it has a text, and a list as long, or an object with the same keys,
 * where it has one, all the way down. `model` was checked already, so
 * `value` goes no deeper than it.
 */
const checkSameShape = Effect.fnUntraced(function* ({ file, value, model, path }: { readonly file: string; readonly value: unknown; readonly model: AppText; readonly path: string }): Effect.fn.Return<void, InvalidApp> {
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

/** The JSON of `file`, which must take at most `APP_LIMITS.appStrings.maxBytes` and be an object. */
const readAppStringsObject = Effect.fnUntraced(function* ({ files, file }: { readonly files: AppFiles; readonly file: string }) {
	yield* checkFileSize({ files, file, maxBytes: APP_LIMITS.appStrings.maxBytes });
	const value = yield* readJson({ files, file });
	if (!Predicate.isObject(value)) {
		return yield* invalidFile({ file, message: 'must be a JSON object' });
	}
	return value;
});

/** The default locale directory's app strings, or `undefined` when it has none, which is an app with no words of its own. Fails unless they are app strings, small enough. */
export const readDefaultAppStrings = Effect.fnUntraced(function* ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }) {
	const file = appStringsFileOf(manifest.defaultLocaleDirectory);
	if (!files.has(file)) {
		return undefined;
	}
	const value = yield* readAppStringsObject({ files, file });
	yield* checkAppText({ file, value, path: '', depth: 0 });
	return value as AppStrings;
});

/**
 * The app strings of the locale directory `directory`, which is not the
 * default: its own, which must have the shape of the default locale
 * directory's, or the default locale directory's when it has none, or an
 * empty object when the app has none. Fails when it has its own and the
 * default locale directory has none.
 */
export const readOtherAppStrings = Effect.fnUntraced(function* ({
	files,
	directory,
	defaultAppStrings,
}: {
	readonly files: AppFiles;
	readonly directory: string;
	readonly defaultAppStrings: AppStrings | undefined;
}) {
	const file = appStringsFileOf(directory);
	if (!files.has(file)) {
		const handed: AppStrings = defaultAppStrings ?? {};
		return handed;
	}
	if (defaultAppStrings === undefined) {
		return yield* invalidFile({ file, message: 'has nothing to translate: the default locale directory has no app strings, so no locale directory has any' });
	}
	const value = yield* readAppStringsObject({ files, file });
	yield* checkSameShape({ file, value, model: defaultAppStrings, path: '' });
	return value as AppStrings;
});
