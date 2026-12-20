/** The validator of `metadata/<directory>/app-strings.json`: texts, and another locale directory's against the default locale directory's. */
import { describe, expect, it } from 'vitest';
import { bytesOf, ENGLISH_APP_STRINGS, JAPANESE_APP_STRINGS, jsonBytesOf, MANIFEST, refusalOf, valueOf } from '../../../../test/test_app.ts';
import { APP_STRINGS_FILE, appStringsFileOf, readDefaultAppStrings, readOtherAppStrings } from '../app_strings.ts';
import { APP_LIMITS } from '../../../../limits.ts';

const FILE = 'metadata/en/app-strings.json';
const OTHER_FILE = 'metadata/ja/app-strings.json';

const defaultRefusalOf = (value: unknown) => refusalOf(readDefaultAppStrings({ files: new Map([[FILE, jsonBytesOf(value)]]), manifest: MANIFEST }));
const otherRefusalOf = (value: unknown) => refusalOf(readOtherAppStrings({ files: new Map([[OTHER_FILE, jsonBytesOf(value)]]), directory: 'ja', defaultAppStrings: ENGLISH_APP_STRINGS }));

/** A value `depth` levels deep: an object holding an object, ..., holding a text. */
const nested = (depth: number): unknown => Array.from({ length: depth }).reduce<unknown>((inner) => ({ inner }), 'deep');

describe('APP_STRINGS_FILE and appStringsFileOf', () => {
	it('are where the app strings of a locale directory are', () => {
		expect(appStringsFileOf('ja')).toBe(OTHER_FILE);
		expect(APP_STRINGS_FILE.exec(OTHER_FILE)?.[1]).toBe('ja');
		expect(APP_STRINGS_FILE.test('metadata/images/app-strings.json')).toBe(false);
	});
});

describe('readDefaultAppStrings', () => {
	it('reads an object of texts, and lists and objects of them, as deep as the app likes', () => {
		expect(valueOf(readDefaultAppStrings({ files: new Map([[FILE, jsonBytesOf(ENGLISH_APP_STRINGS)]]), manifest: MANIFEST }))).toEqual(ENGLISH_APP_STRINGS);
		expect(defaultRefusalOf({})).toBeUndefined();
		expect(defaultRefusalOf(nested(APP_LIMITS.appStrings.maxDepth))).toBeUndefined();
	});

	it('refuses a file that is not an object', () => {
		expect(defaultRefusalOf(['a', 'b'])).toEqual({ file: FILE, reasons: [{ path: '', message: 'must be a JSON object' }] });
		expect(defaultRefusalOf('words')?.reasons[0]?.message).toBe('must be a JSON object');
	});

	it.each([
		['a number', { caption: { count: 3 } }, 'caption.count'],
		['true', { suits: ['hearts', true] }, 'suits.1'],
		['null', { title: null }, 'title'],
	])('refuses %s, which is not a text, saying where it is', (_label, value, path) => {
		expect(defaultRefusalOf(value)).toEqual({ file: FILE, reasons: [{ path, message: 'is not a text: app strings hold texts, and lists and objects of them' }] });
	});

	it(`refuses app strings more than ${APP_LIMITS.appStrings.maxDepth} levels deep`, () => {
		const refusal = defaultRefusalOf(nested(APP_LIMITS.appStrings.maxDepth + 1));
		expect(refusal?.reasons[0]?.message).toBe(`is more than ${APP_LIMITS.appStrings.maxDepth} levels deep`);
		expect(refusal?.reasons[0]?.path.split('.')).toHaveLength(APP_LIMITS.appStrings.maxDepth);
	});

	it(`refuses a file of more than ${APP_LIMITS.appStrings.maxBytes} bytes`, () => {
		const files = new Map([[FILE, bytesOf(JSON.stringify({ long: 'x'.repeat(APP_LIMITS.appStrings.maxBytes) }))]]);
		expect(refusalOf(readDefaultAppStrings({ files, manifest: MANIFEST }))?.reasons[0]?.message).toMatch(/may take at most 64 KB$/);
	});

	it('gives nothing when the default locale directory has none, which is an app with no words of its own', () => {
		expect(valueOf(readDefaultAppStrings({ files: new Map(), manifest: MANIFEST }))).toBeUndefined();
	});
});

describe('readOtherAppStrings', () => {
	it("hands a locale directory with none of its own the default locale directory's, or an empty object when the app has none", () => {
		expect(valueOf(readOtherAppStrings({ files: new Map(), directory: 'ja', defaultAppStrings: ENGLISH_APP_STRINGS }))).toEqual(ENGLISH_APP_STRINGS);
		expect(valueOf(readOtherAppStrings({ files: new Map(), directory: 'ja', defaultAppStrings: undefined }))).toEqual({});
	});

	it('refuses app strings in a locale directory when the default locale directory has none', () => {
		expect(refusalOf(readOtherAppStrings({ files: new Map([[OTHER_FILE, jsonBytesOf(JAPANESE_APP_STRINGS)]]), directory: 'ja', defaultAppStrings: undefined }))).toEqual({
			file: OTHER_FILE,
			reasons: [{ path: '', message: 'has nothing to translate: the default locale directory has no app strings, so no locale directory has any' }],
		});
	});

	it("reads another locale directory's app strings of the default locale directory's shape, whatever the order of their keys", () => {
		expect(otherRefusalOf(JAPANESE_APP_STRINGS)).toBeUndefined();
		expect(otherRefusalOf({ suits: ['ハート', 'スペード'], caption: { pass: '{actor}はパス', take: '{actor}が{count}枚取る' } })).toBeUndefined();
	});

	it('refuses a key the default locale directory has and this one has not', () => {
		expect(otherRefusalOf({ caption: { take: '{actor}が{count}枚取る' }, suits: ['ハート', 'スペード'] })).toEqual({
			file: OTHER_FILE,
			reasons: [{ path: 'caption.pass', message: "is missing: the default locale directory's app strings have it, and every locale directory's have the same keys" }],
		});
	});

	it('refuses a key the default locale directory has not', () => {
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, extra: 'もう一つ' })?.reasons).toEqual([{ path: 'extra', message: "is not in the default locale directory's app strings, and every locale directory's have the same keys" }]);
	});

	it('refuses a list of another length', () => {
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, suits: ['ハート'] })?.reasons).toEqual([{ path: 'suits', message: "has 1 item, and 2 in the default locale directory's app strings" }]);
	});

	it('refuses something else where the default locale directory has a text, a list or an object', () => {
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, caption: 'キャプション' })?.reasons).toEqual([{ path: 'caption', message: "is a text, and an object in the default locale directory's app strings" }]);
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, suits: ['ハート', ['スペ', 'ード']] })?.reasons).toEqual([{ path: 'suits.1', message: "is a list, and a text in the default locale directory's app strings" }]);
		expect(otherRefusalOf({ ...JAPANESE_APP_STRINGS, suits: ['ハート', 2] })?.reasons).toEqual([{ path: 'suits.1', message: "is neither a text, a list nor an object, and a text in the default locale directory's app strings" }]);
	});

	it('refuses a file that is not an object', () => {
		expect(otherRefusalOf(['ハート'])?.reasons).toEqual([{ path: '', message: 'must be a JSON object' }]);
	});
});
