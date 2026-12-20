/** The validator of `manifest.json`: its form, and reading it. */
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { bytesOf, changedApp, jsonBytesOf, MANIFEST, refusalOf, validApp, valueOf } from '../../test/test_app.ts';
import { LOCALE_DIRECTORY_PATTERN, LOCALE_PATTERN, localeDirectoryFilePattern, localeDirectoryNamesOf, localesOf, MANIFEST_FILE, Manifest, APP_SCHEMA_VERSION, readManifest } from '../manifest.ts';
import { APP_LIMITS } from '../../limits.ts';

const isManifest = Schema.is(Manifest);
const decodesStrictly = (value: unknown): boolean => Schema.decodeUnknownExit(Manifest, { onExcessProperty: 'error' })(value)._tag === 'Success';
const manifestWith = (changes: Readonly<Record<string, unknown>>) => ({ ...MANIFEST, ...changes });

describe('Manifest', () => {
	it('takes the version of the app, how many agents the app has, each locale with its directory, and the default locale directory', () => {
		expect(isManifest(MANIFEST)).toBe(true);
		expect(isManifest({ schemaVersion: APP_SCHEMA_VERSION, agentCount: 1, localeDirectories: { 'ja-JP': 'ja' }, defaultLocaleDirectory: 'ja' })).toBe(true);
		expect(isManifest(manifestWith({ localeDirectories: { 'zh-TW': 'zh-hant', 'zh-HK': 'zh-hant', 'pt-BR': 'pt-2' }, defaultLocaleDirectory: 'zh-hant' }))).toBe(true);
	});

	it.each([
		['another version', manifestWith({ schemaVersion: 2 })],
		['no agent', manifestWith({ agentCount: 0 })],
		['a count below 0', manifestWith({ agentCount: -1 })],
		['a count that is not whole', manifestWith({ agentCount: 1.5 })],
		['no locale', manifestWith({ localeDirectories: {} })],
		['a language alone for a locale', manifestWith({ localeDirectories: { en: 'en' } })],
		['a locale with a script', manifestWith({ localeDirectories: { 'zh-Hant-TW': 'zh' } })],
		['a locale in other capitals', manifestWith({ localeDirectories: { 'en-us': 'en' } })],
		['a directory with capitals', manifestWith({ localeDirectories: { 'en-US': 'En' }, defaultLocaleDirectory: 'En' })],
		['a directory named images', manifestWith({ localeDirectories: { 'en-US': 'images' }, defaultLocaleDirectory: 'images' })],
		['a directory named agent-icons', manifestWith({ localeDirectories: { 'en-US': 'agent-icons' }, defaultLocaleDirectory: 'agent-icons' })],
		['a directory with a slash', manifestWith({ localeDirectories: { 'en-US': 'en/us' }, defaultLocaleDirectory: 'en/us' })],
		['no default locale directory', { schemaVersion: 1, agentCount: 3, localeDirectories: { 'en-US': 'en' } }],
		['the old default language', { schemaVersion: 1, agentCount: 3, defaultLanguage: 'en' }],
	])('refuses %s', (_label, value) => {
		expect(decodesStrictly(value)).toBe(false);
	});

	it(`takes at most ${APP_LIMITS.manifest.maxLocales} locales`, () => {
		const localesOfCount = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`${String.fromCharCode(97 + Math.floor(index / 26))}${String.fromCharCode(97 + (index % 26))}-US`, 'en']));
		expect(decodesStrictly(manifestWith({ localeDirectories: localesOfCount(APP_LIMITS.manifest.maxLocales) }))).toBe(true);
		expect(decodesStrictly(manifestWith({ localeDirectories: localesOfCount(APP_LIMITS.manifest.maxLocales + 1) }))).toBe(false);
	});

	it('refuses a key it has no place for, when read as an app reads it', () => {
		expect(decodesStrictly(MANIFEST)).toBe(true);
		expect(decodesStrictly(manifestWith({ name: 'Pick Up' }))).toBe(false);
	});

	it('describes every key, for the spec', () => {
		for (const [key, field] of Object.entries(Manifest.fields)) {
			expect(field.ast.context?.annotations?.description, key).toBeTruthy();
		}
	});
});

describe('LOCALE_PATTERN and LOCALE_DIRECTORY_PATTERN', () => {
	it('take a language and a region for a locale, and nothing else', () => {
		expect(['en-US', 'ja-JP', 'zh-TW', 'pt-BR'].every((locale) => LOCALE_PATTERN.test(locale))).toBe(true);
		expect(['en', 'EN-US', 'en-us', 'zh-Hant', 'es-419', 'zh-Hant-TW'].some((locale) => LOCALE_PATTERN.test(locale))).toBe(false);
	});

	it('take lowercase letters, digits and - for a directory, but not the names of the two other folders of metadata/', () => {
		expect(['en', 'ja', 'zh-hant', 'en-2', 'images-ja', 'icons'].every((directory) => LOCALE_DIRECTORY_PATTERN.test(directory))).toBe(true);
		expect(['images', 'agent-icons', 'En', 'en_us', 'en/us', ''].some((directory) => LOCALE_DIRECTORY_PATTERN.test(directory))).toBe(false);
	});
});

describe('localeDirectoryFilePattern', () => {
	it("is where a file of a locale directory is, with the directory's name, and never in images/ or agent-icons/", () => {
		const place = localeDirectoryFilePattern('description.md');
		expect(place.exec('metadata/zh-hant/description.md')?.[1]).toBe('zh-hant');
		expect(['metadata/images/description.md', 'metadata/agent-icons/description.md', 'metadata/en/descriptionxmd', 'metadata/description.md', 'metadata/a/b/description.md'].some((file) => place.test(file))).toBe(false);
	});
});

describe('localesOf and localeDirectoryNamesOf', () => {
	it('give the locales of a directory, and every directory the manifest names, the default first', () => {
		expect(localesOf({ manifest: MANIFEST, directory: 'en' })).toEqual(['en-GB', 'en-US']);
		expect(localeDirectoryNamesOf(MANIFEST)).toEqual(['en', 'ja']);
		expect(localeDirectoryNamesOf(manifestWith({ defaultLocaleDirectory: 'ja' }))).toEqual(['ja', 'en']);
	});
});

describe('readManifest', () => {
	it('reads the manifest of an app', () => {
		expect(valueOf(readManifest(validApp()))).toEqual(MANIFEST);
	});

	it('fails with everything wrong with it, each where it is', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf({ schemaVersion: 1, agentCount: -1, localeDirectories: { en: 'en', 'ja-JP': 'JA' }, defaultLocaleDirectory: 'images', name: 'Pick Up' }) });
		expect(refusalOf(readManifest(files))).toEqual({
			file: MANIFEST_FILE,
			reasons: [
				{ path: 'name', message: 'unknown key' },
				{ path: 'agentCount', message: 'must be 1 or more: an app has at least one agent, so that one person can take part with an agent in every other place' },
				{ path: 'localeDirectories.ja-JP', message: 'must be the name of a locale directory: lowercase letters, digits and -, and not images or agent-icons' },
				{ path: 'defaultLocaleDirectory', message: 'must be the name of a locale directory: lowercase letters, digits and -, and not images or agent-icons' },
			],
		});
	});

	it('refuses an app with no agent', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ agentCount: 0 })) });
		expect(refusalOf(readManifest(files))).toEqual({ file: MANIFEST_FILE, reasons: [{ path: 'agentCount', message: 'must be 1 or more: an app has at least one agent, so that one person can take part with an agent in every other place' }] });
	});

	it('names a key of the map that is not a locale', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ localeDirectories: { en: 'en', 'ja-JP': 'ja' } })) });
		expect(refusalOf(readManifest(files))?.reasons).toEqual([{ path: 'localeDirectories.en', message: 'must be a locale: a language in two lowercase letters, -, and a region in two capitals, such as en-US' }]);
	});

	it('refuses a default locale directory that no locale has', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ localeDirectories: { 'ja-JP': 'ja' }, defaultLocaleDirectory: 'en' })) });
		expect(refusalOf(readManifest(files))).toEqual({
			file: MANIFEST_FILE,
			reasons: [{ path: 'defaultLocaleDirectory', message: 'is the directory of no locale in localeDirectories: the default locale directory holds the words of a locale the manifest names' }],
		});
	});

	it('fails when it is not JSON, or is missing', () => {
		expect(refusalOf(readManifest(changedApp({ [MANIFEST_FILE]: bytesOf('agentCount: 3') })))?.reasons[0]?.message).toMatch(/^cannot be read as JSON/);
		expect(refusalOf(readManifest(changedApp({ [MANIFEST_FILE]: undefined })))?.reasons).toEqual([{ path: '', message: 'is missing' }]);
	});
});
