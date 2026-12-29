import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { bytesOf } from '../../../schema/sync/test/making.ts';
import { ENGLISH_APP_STRINGS, JAPANESE_APP_STRINGS, jsonBytesOf, MANIFEST, refusalOrNone } from '../../../test/making.ts';
import { APP_STRINGS_FILE, appStringsFileOf, checkOtherAppStrings, readDefaultAppStrings } from '../app_strings.ts';
import { APP_LIMITS } from '../../../app/limits.ts';

const FILE = 'metadata/en/app-strings.json';
const OTHER_FILE = 'metadata/ja/app-strings.json';

const defaultRefusalOf = (value: unknown) => refusalOrNone(readDefaultAppStrings({ files: new Map([[FILE, jsonBytesOf(value)]]), manifest: MANIFEST }));
const otherRefusalOf = (value: unknown) => refusalOrNone(checkOtherAppStrings({ files: new Map([[OTHER_FILE, jsonBytesOf(value)]]), directory: 'ja', defaultAppStrings: ENGLISH_APP_STRINGS }));

/** A value `depth` levels deep: an object holding an object, ..., holding a text. */
const nested = (depth: number): unknown => Array.from({ length: depth }).reduce<unknown>((inner) => ({ inner }), 'deep');

describe('APP_STRINGS_FILE', () => {
	it('is where the app strings of a locale directory are', () => {
		expect(APP_STRINGS_FILE.exec(OTHER_FILE)?.[1]).toBe('ja');
		expect(APP_STRINGS_FILE.test('metadata/images/app-strings.json')).toBe(false);
	});
});

describe('readDefaultAppStrings', () => {
	it('reads an object of texts, and lists and objects of them, as deep as the app likes', () => {
		expect(Effect.runSync(readDefaultAppStrings({ files: new Map([[FILE, jsonBytesOf(ENGLISH_APP_STRINGS)]]), manifest: MANIFEST }))).toEqual(ENGLISH_APP_STRINGS);
		expect(defaultRefusalOf({})).toBeUndefined();
		expect(defaultRefusalOf(nested(APP_LIMITS.appStrings.maxDepth))).toBeUndefined();
	});

	it('refuses a file that is not an object', () => {
		expect(defaultRefusalOf(['a', 'b'])).toEqual({ file: FILE, mistakes: [{ path: '', message: 'must be a JSON object' }] });
		expect(defaultRefusalOf('words')?.mistakes[0]?.message).toBe('must be a JSON object');
	});

	it.each([
		['a number', { caption: { count: 3 } }, 'caption.count'],
		['true', { sizes: ['small', true] }, 'sizes.1'],
		['null', { title: null }, 'title'],
	])('refuses %s, which is not a text, saying where it is', (_label, value, path) => {
		expect(defaultRefusalOf(value)).toEqual({ file: FILE, mistakes: [{ path, message: 'is not a text: app strings hold texts, and lists and objects of them' }] });
	});

	it(`refuses app strings more than ${APP_LIMITS.appStrings.maxDepth} levels deep`, () => {
		const refusal = defaultRefusalOf(nested(APP_LIMITS.appStrings.maxDepth + 1));
		expect(refusal?.mistakes[0]?.message).toBe(`is more than ${APP_LIMITS.appStrings.maxDepth} levels deep`);
		expect(refusal?.mistakes[0]?.path.split('.')).toHaveLength(APP_LIMITS.appStrings.maxDepth);
	});

	it(`refuses a file of more than ${APP_LIMITS.appStrings.maxBytes} bytes`, () => {
		const files = new Map([[FILE, bytesOf(JSON.stringify({ long: 'x'.repeat(APP_LIMITS.appStrings.maxBytes) }))]]);
		expect(refusalOrNone(readDefaultAppStrings({ files, manifest: MANIFEST }))?.mistakes[0]?.message).toMatch(/may take at most 64 KB$/);
	});

	it('gives nothing when the default locale directory has none, which is an app with no words of its own', () => {
		expect(Effect.runSync(readDefaultAppStrings({ files: new Map(), manifest: MANIFEST }))).toBeUndefined();
	});
});

describe('checkOtherAppStrings', () => {
	it("takes a locale directory with none of its own, whether the app has any or none", () => {
		expect(refusalOrNone(checkOtherAppStrings({ files: new Map(), directory: 'ja', defaultAppStrings: ENGLISH_APP_STRINGS }))).toBeUndefined();
		expect(refusalOrNone(checkOtherAppStrings({ files: new Map(), directory: 'ja', defaultAppStrings: undefined }))).toBeUndefined();
	});

	it('refuses app strings in a locale directory when the default locale directory has none', () => {
		expect(refusalOrNone(checkOtherAppStrings({ files: new Map([[OTHER_FILE, jsonBytesOf(JAPANESE_APP_STRINGS)]]), directory: 'ja', defaultAppStrings: undefined }))).toEqual({
			file: OTHER_FILE,
			mistakes: [{ path: '', message: 'has nothing to translate: the default locale directory has no app strings, so no locale directory has any' }],
		});
	});

	it("takes another locale directory's app strings of the default locale directory's shape, whatever the order of their keys", () => {
		expect(otherRefusalOf(JAPANESE_APP_STRINGS)).toBeUndefined();
		expect(otherRefusalOf({ sizes: ['小', '大'], caption: { pass: '{actor}はパス', take: '{actor}が{count}個取る' } })).toBeUndefined();
	});

	it('refuses a key the default locale directory has and this one has not', () => {
		expect(otherRefusalOf({ caption: { take: '{actor}が{count}個取る' }, sizes: ['小', '大'] })).toEqual({
			file: OTHER_FILE,
			mistakes: [{ path: 'caption.pass', message: "is missing: the default locale directory's app strings have it, and every locale directory's have the same keys" }],
		});
	});

	it('refuses a key the default locale directory has not', () => {
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, extra: 'もう一つ' })?.mistakes).toEqual([{ path: 'extra', message: "is not in the default locale directory's app strings, and every locale directory's have the same keys" }]);
	});

	it('refuses a list of another length', () => {
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, sizes: ['小'] })?.mistakes).toEqual([{ path: 'sizes', message: "has 1 item, and 2 in the default locale directory's app strings" }]);
	});

	it('refuses something else where the default locale directory has a text, a list or an object', () => {
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, caption: 'キャプション' })?.mistakes).toEqual([{ path: 'caption', message: "is a text, and an object in the default locale directory's app strings" }]);
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, sizes: ['小', ['大', 'きい']] })?.mistakes).toEqual([{ path: 'sizes.1', message: "is a list, and a text in the default locale directory's app strings" }]);
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, sizes: ['小', 2] })?.mistakes).toEqual([{ path: 'sizes.1', message: "is neither a text, a list nor an object, and a text in the default locale directory's app strings" }]);
	});

	it('refuses a file that is not an object', () => {
		expect(otherRefusalOf(['小'])?.mistakes).toEqual([{ path: '', message: 'must be a JSON object' }]);
	});
});

it('gives where the app strings of a locale directory are', () => {
	expect(APP_STRINGS_FILE.exec(appStringsFileOf('ja'))?.[1]).toBe('ja');
});
