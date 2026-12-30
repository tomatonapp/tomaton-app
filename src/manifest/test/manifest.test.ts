import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_MANIFEST as ASYNC_MANIFEST } from '../../schema/async/test/making.ts';
import { bytesOf } from '../../schema/sync/test/making.ts';
import { changedApp, jsonBytesOf, MANIFEST, refusalOrNone } from '../../test/making.ts';
import { localeDirectoryFilePattern, localeDirectoryNamesOf, localesOf, MANIFEST_FILE, Manifest, readManifest } from '../manifest.ts';
import { APP_LIMITS } from '../../app/limits.ts';

const isManifest = Schema.is(Manifest);
const decodesStrictly = (value: unknown): boolean => Schema.decodeUnknownExit(Manifest, { onExcessProperty: 'error' })(value)._tag === 'Success';
const manifestWith = (changes: Readonly<Record<string, unknown>>) => ({ ...MANIFEST, ...changes });
const asyncManifestWith = (changes: Readonly<Record<string, unknown>>) => ({ ...ASYNC_MANIFEST, ...changes });

describe('Manifest', () => {
	it('takes the version, the type, how many actors take part, how many agents there are, each locale with its directory, and the default locale directory', () => {
		expect(isManifest(MANIFEST)).toBe(true);
		expect(isManifest(manifestWith({ actors: { min: 1, max: 100 }, agentCount: 100, localeDirectories: { 'ja-JP': 'ja' }, defaultLocaleDirectory: 'ja' }))).toBe(true);
		expect(isManifest(manifestWith({ localeDirectories: { 'zh-TW': 'zh-hant', 'zh-HK': 'zh-hant', 'pt-BR': 'pt-2' }, defaultLocaleDirectory: 'zh-hant' }))).toBe(true);
	});

	it.each([
		['another version', manifestWith({ schemaVersion: 1 })],
		['another type', manifestWith({ type: 'other' })],
		['a length of a session, which only an async app has', manifestWith({ sessionSeconds: { min: 10, max: 20 } })],
		['no type', manifestWith({ type: undefined })],
		['no actor', manifestWith({ actors: { min: 0, max: 5 } })],
		['more than 100 actors', manifestWith({ actors: { min: 2, max: 101 } })],
		['a number of actors that is not whole', manifestWith({ actors: { min: 1.5, max: 5 } })],
		['no highest number of actors', manifestWith({ actors: { min: 2 } })],
		['no number of agents', manifestWith({ agentCount: undefined })],
		['no agent', manifestWith({ agentCount: 0 })],
		['a number of agents that is not whole', manifestWith({ agentCount: 1.5 })],
		['more than 100 agents', manifestWith({ agentCount: 101 })],
		['a number of agents in a string', manifestWith({ agentCount: '2' })],
		['no locale', manifestWith({ localeDirectories: {} })],
		['a language alone for a locale', manifestWith({ localeDirectories: { en: 'en' } })],
		['a locale with a script', manifestWith({ localeDirectories: { 'zh-Hant-TW': 'zh' } })],
		['a locale in other capitals', manifestWith({ localeDirectories: { 'en-us': 'en' } })],
		['a directory with capitals', manifestWith({ localeDirectories: { 'en-US': 'En' }, defaultLocaleDirectory: 'En' })],
		['a directory named images', manifestWith({ localeDirectories: { 'en-US': 'images' }, defaultLocaleDirectory: 'images' })],
		['a directory named agent-icons', manifestWith({ localeDirectories: { 'en-US': 'agent-icons' }, defaultLocaleDirectory: 'agent-icons' })],
		['a directory with a slash', manifestWith({ localeDirectories: { 'en-US': 'en/us' }, defaultLocaleDirectory: 'en/us' })],
		['no default locale directory', manifestWith({ defaultLocaleDirectory: undefined })],
		['no locales', manifestWith({ localeDirectories: undefined })],
	])('refuses %s', (_label, value) => {
		expect(decodesStrictly(value)).toBe(false);
	});

	it('takes, of an async app, how long a session may last too, and the same seconds twice', () => {
		expect(decodesStrictly(ASYNC_MANIFEST)).toBe(true);
		expect(decodesStrictly(asyncManifestWith({ actors: { min: 1, max: 10 }, sessionSeconds: { min: 10, max: 120 } }))).toBe(true);
		expect(decodesStrictly(asyncManifestWith({ sessionSeconds: { min: 30, max: 30 } }))).toBe(true);
	});

	it.each([
		['no length of a session', { sessionSeconds: undefined }],
		['a session of less than 10 seconds', { sessionSeconds: { min: 9, max: 20 } }],
		['a session of more than 120 seconds', { sessionSeconds: { min: 10, max: 121 } }],
		['seconds that are not whole', { sessionSeconds: { min: 10.5, max: 20 } }],
		['no longest session', { sessionSeconds: { min: 10 } }],
		['more than 10 actors', { actors: { min: 1, max: 11 } }],
	])('refuses an async app with %s', (_, changes) => {
		expect(decodesStrictly(asyncManifestWith(changes))).toBe(false);
	});

	it(`takes at most ${APP_LIMITS.manifest.maxLocales} locales`, () => {
		const localesOfCount = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`${String.fromCharCode(97 + Math.floor(index / 26))}${String.fromCharCode(97 + (index % 26))}-US`, 'en']));
		expect(decodesStrictly(manifestWith({ localeDirectories: localesOfCount(APP_LIMITS.manifest.maxLocales) }))).toBe(true);
		expect(decodesStrictly(manifestWith({ localeDirectories: localesOfCount(APP_LIMITS.manifest.maxLocales + 1) }))).toBe(false);
	});

	it('refuses a key it has no place for, when read as an app reads it', () => {
		expect(decodesStrictly(MANIFEST)).toBe(true);
		expect(decodesStrictly(manifestWith({ name: 'Stones' }))).toBe(false);
	});

	it('describes every key of each type, for the spec', () => {
		for (const { fields } of Manifest.members) {
			for (const [key, field] of Object.entries(fields)) {
				expect(field.ast.context?.annotations?.description, key).toBeTruthy();
			}
		}
	});
});

describe('the names of a manifest', () => {
	const takesLocale = (locale: string) => decodesStrictly(manifestWith({ localeDirectories: { [locale]: 'en' } }));
	const takesDirectory = (directory: string) => decodesStrictly(manifestWith({ localeDirectories: { 'en-US': directory }, defaultLocaleDirectory: directory }));

	it('are a language and a region for a locale, and nothing else', () => {
		expect(['en-US', 'ja-JP', 'zh-TW', 'pt-BR'].every(takesLocale)).toBe(true);
		expect(['en', 'EN-US', 'en-us', 'zh-Hant', 'es-419', 'zh-Hant-TW'].some(takesLocale)).toBe(false);
	});

	it('are lowercase letters, digits and - for a directory, but not the names of the two other folders of metadata/', () => {
		expect(['en', 'ja', 'zh-hant', 'en-2', 'images-ja', 'icons'].every(takesDirectory)).toBe(true);
		expect(['images', 'agent-icons', 'En', 'en_us', 'en/us', ''].some(takesDirectory)).toBe(false);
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
		expect(Effect.runSync(readManifest(changedApp()))).toEqual(MANIFEST);
	});

	it('fails with everything wrong with it, each where it is', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf({ schemaVersion: 2, type: 'sync', actors: { min: 0, max: 5 }, agentCount: 0, localeDirectories: { en: 'en', 'ja-JP': 'JA' }, defaultLocaleDirectory: 'images', name: 'Stones' }) });
		expect(refusalOrNone(readManifest(files))).toEqual({
			file: MANIFEST_FILE,
			mistakes: [
				{ path: 'name', message: 'Expected no excess property' },
				{ path: 'actors.min', message: 'must be a whole number from 1 to 100' },
				{ path: 'agentCount', message: 'must be a whole number from 1 to 100' },
				{ path: 'localeDirectories.ja-JP', message: 'must be the name of a locale directory: lowercase letters, digits and -, and not images or agent-icons' },
				{ path: 'defaultLocaleDirectory', message: 'must be the name of a locale directory: lowercase letters, digits and -, and not images or agent-icons' },
			],
		});
	});

	it('reads that of an async app, whose type says that it has the length of a session', () => {
		const manifest = Effect.runSync(readManifest(changedApp({ [MANIFEST_FILE]: jsonBytesOf(ASYNC_MANIFEST) })));
		expect(manifest).toEqual(ASYNC_MANIFEST);
		expect(manifest.type === 'async' && manifest.sessionSeconds).toEqual({ min: 10, max: 60 });
	});

	it.each([{ type: 'other' }, { type: undefined }, { type: 5 }])('tells the type $type alone, and names the two there are, since the type says which keys there are', ({ type }) => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ type, agentCount: 0, name: 'Stones' })) });
		expect(refusalOrNone(readManifest(files))).toEqual({ file: MANIFEST_FILE, mistakes: [{ path: 'type', message: 'must be "sync" or "async"' }] });
	});

	it.each<readonly [string, Readonly<Record<string, unknown>>, ReadonlyArray<{ readonly path: string; readonly message: string }>]>([
		['no length of a session', { sessionSeconds: undefined }, [{ path: 'sessionSeconds', message: 'Missing key' }]],
		['a length outside the limits', { sessionSeconds: { min: 9, max: 121 } }, [
			{ path: 'sessionSeconds.min', message: 'must be a whole number of seconds from 10 to 120' },
			{ path: 'sessionSeconds.max', message: 'must be a whole number of seconds from 10 to 120' },
		]],
		['a shortest session longer than the longest', { sessionSeconds: { min: 30, max: 20 } }, [{ path: 'sessionSeconds', message: '"min" must not be greater than "max"' }]],
		['fewer actors at most than at least', { actors: { min: 3, max: 2 } }, [{ path: 'actors', message: '"min" must not be greater than "max"' }]],
		['11 actors', { actors: { min: 2, max: 11 } }, [{ path: 'actors.max', message: 'must be a whole number from 1 to 10' }]],
	])('refuses an async app with %s, and says where', (_, changes, mistakes) => {
		expect(refusalOrNone(readManifest(changedApp({ [MANIFEST_FILE]: jsonBytesOf(asyncManifestWith(changes)) })))).toEqual({ file: MANIFEST_FILE, mistakes });
	});

	it('refuses the length of a session in a sync app', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ sessionSeconds: { min: 10, max: 20 } })) });
		expect(refusalOrNone(readManifest(files))?.mistakes).toEqual([{ path: 'sessionSeconds', message: 'Expected no excess property' }]);
	});

	it.each([1, 3])('tells a manifest of version %j that its app has to be converted, and none of its other mistakes', (schemaVersion) => {
		const { type: _type, actors: _actors, ...others } = MANIFEST;
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf({ ...others, schemaVersion, name: 'Stones' }) });
		expect(refusalOrNone(readManifest(files))).toEqual({
			file: MANIFEST_FILE,
			mistakes: [{ path: 'schemaVersion', message: 'must be 2: this app is written for another version of the format, and has to be converted' }],
		});
	});

	it.each([
		{ schemaVersion: undefined, message: 'Missing key' },
		{ schemaVersion: '2', message: 'Expected 2' },
		{ schemaVersion: null, message: 'Expected 2' },
	])('tells a version that is no number, $schemaVersion, beside the other mistakes', ({ schemaVersion, message }) => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ schemaVersion, agentCount: 0 })) });
		expect(refusalOrNone(readManifest(files))?.mistakes).toEqual([
			{ path: 'schemaVersion', message },
			{ path: 'agentCount', message: 'must be a whole number from 1 to 100' },
		]);
	});

	it('refuses JSON that is no object', () => {
		expect(refusalOrNone(readManifest(changedApp({ [MANIFEST_FILE]: jsonBytesOf(null) })))?.mistakes).toHaveLength(1);
	});

	it('refuses fewer actors at most than at least, and takes as many', () => {
		const read = (actors: Manifest['actors']) => readManifest(changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ actors })) }));
		expect(refusalOrNone(read({ min: 3, max: 2 }))).toEqual({ file: MANIFEST_FILE, mistakes: [{ path: 'actors', message: '"min" must not be greater than "max"' }] });
		expect(refusalOrNone(read({ min: 3, max: 3 }))).toBeUndefined();
	});

	it('names a key of the map that is not a locale', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ localeDirectories: { en: 'en', 'ja-JP': 'ja' } })) });
		expect(refusalOrNone(readManifest(files))?.mistakes).toEqual([{ path: 'localeDirectories.en', message: 'must be a locale: a language in two lowercase letters, -, and a region in two capitals, such as en-US' }]);
	});

	it('refuses a default locale directory that no locale has', () => {
		const files = changedApp({ [MANIFEST_FILE]: jsonBytesOf(manifestWith({ localeDirectories: { 'ja-JP': 'ja' }, defaultLocaleDirectory: 'en' })) });
		expect(refusalOrNone(readManifest(files))).toEqual({
			file: MANIFEST_FILE,
			mistakes: [{ path: 'defaultLocaleDirectory', message: 'is the directory of no locale in localeDirectories: the default locale directory holds the words of a locale the manifest names' }],
		});
	});

	it('fails when it is not JSON, or is missing', () => {
		expect(refusalOrNone(readManifest(changedApp({ [MANIFEST_FILE]: bytesOf('type: sync') })))?.mistakes[0]?.message).toMatch(/^cannot be read as JSON/);
		expect(refusalOrNone(readManifest(changedApp({ [MANIFEST_FILE]: undefined })))?.mistakes).toEqual([{ path: '', message: 'is missing' }]);
	});
});
