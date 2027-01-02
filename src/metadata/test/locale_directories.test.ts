import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Manifest } from '../../manifest/manifest.ts';
import { bytesOf } from '../../schema/sync/test/making.ts';
import { changedApp, type Changes, JAPANESE_APP_STRINGS, jsonBytesOf, MANIFEST, NO_CONFIG_FIELDS, refusalOrNone } from '../../test/making.ts';
import { checkLocaleDirectories } from '../locale_directories.ts';

const check = ({ changes = {}, manifest = MANIFEST }: { readonly changes?: Changes; readonly manifest?: Manifest }) =>
	checkLocaleDirectories({ files: changedApp(changes), manifest, configFields: NO_CONFIG_FIELDS });
const refusalWith = (given: Parameters<typeof check>[0]) => refusalOrNone(check(given));

/** The Japanese directory's three files taken out, and its picture. */
const WITHOUT_JAPANESE: Changes = {
	'metadata/ja/display-strings.json': undefined,
	'metadata/ja/app-strings.json': undefined,
	'metadata/ja/description.md': undefined,
	'metadata/images/pile-ja.png': undefined,
};

describe('checkLocaleDirectories', () => {
	it('takes locale directories whose every file is right, and gives nothing', () => {
		expect(Effect.runSync(check({}))).toBeUndefined();
	});

	it('checks the default locale directory first, whatever its name', () => {
		const changes = { 'metadata/en/display-strings.json': bytesOf('{}'), 'metadata/ja/display-strings.json': bytesOf('{}') };
		expect(refusalWith({ changes })?.file).toBe('metadata/en/display-strings.json');
		expect(refusalWith({ changes, manifest: { ...MANIFEST, defaultLocaleDirectory: 'ja' } })?.file).toBe('metadata/ja/display-strings.json');
	});

	it('takes a directory with no display strings or app strings of its own', () => {
		expect(refusalWith({ changes: { 'metadata/ja/display-strings.json': undefined, 'metadata/ja/app-strings.json': undefined } })).toBeUndefined();
	});

	it('takes an app with no app strings', () => {
		expect(refusalWith({ changes: { 'metadata/en/app-strings.json': undefined, 'metadata/ja/app-strings.json': undefined } })).toBeUndefined();
	});

	it('takes an app with one locale directory, for any number of locales', () => {
		const manifest: Manifest = { ...MANIFEST, localeDirectories: { 'en-US': 'en', 'en-GB': 'en', 'en-AU': 'en' } };
		expect(refusalWith({ changes: WITHOUT_JAPANESE, manifest })).toBeUndefined();
	});

	it('takes a directory with any name the manifest gives it', () => {
		const manifest: Manifest = { ...MANIFEST, localeDirectories: { 'en-US': 'en', 'zh-TW': 'zh-hant', 'zh-HK': 'zh-hant' } };
		expect(refusalWith({ changes: { ...WITHOUT_JAPANESE, 'metadata/zh-hant/description.md': bytesOf('# 石\n') }, manifest })).toBeUndefined();
	});

	it('refuses a directory the manifest names that the app does not have, saying which locales are mapped to it', () => {
		expect(refusalWith({ changes: WITHOUT_JAPANESE })).toEqual({ file: 'metadata/ja/', mistakes: [{ path: '', message: 'is missing: the manifest maps ja-JP to it' }] });
		expect(refusalWith({ manifest: { ...MANIFEST, localeDirectories: { ...MANIFEST.localeDirectories, 'fr-FR': 'fr', 'fr-CA': 'fr' } } })).toEqual({
			file: 'metadata/fr/',
			mistakes: [{ path: '', message: 'is missing: the manifest maps fr-CA, fr-FR to it' }],
		});
	});

	it('refuses a directory the app has that the manifest does not name', () => {
		expect(refusalWith({ manifest: { ...MANIFEST, localeDirectories: { 'en-US': 'en' } } })).toEqual({
			file: 'metadata/ja/',
			mistakes: [{ path: '', message: 'is a locale directory the manifest does not name: every folder of metadata/ but images/ and agent-icons/ is the directory of a locale of localeDirectories' }],
		});
	});

	// Each mistake is in a file checked later than the one before it, so the order of the checks is what is tested.
	it('checks the display strings, the app strings and the description of each directory in turn', () => {
		const files = ['en/display-strings.json', 'en/app-strings.json', 'en/description.md', 'ja/display-strings.json', 'ja/app-strings.json', 'ja/description.md'].map((name) => `metadata/${name}`);
		for (const [index, file] of files.entries()) {
			const changes = Object.fromEntries(files.slice(index).map((wrong) => [wrong, new Uint8Array([0xff])]));
			expect(refusalWith({ changes })?.file).toBe(file);
		}
	});

	it("refuses an app without the default locale directory's display strings", () => {
		expect(refusalWith({ changes: { 'metadata/en/display-strings.json': undefined } })?.file).toBe('metadata/en/display-strings.json');
	});

	it('refuses a directory without its description', () => {
		expect(refusalWith({ changes: { 'metadata/ja/description.md': undefined } })).toEqual({ file: 'metadata/ja/description.md', mistakes: [{ path: '', message: 'is missing' }] });
	});

	it('refuses a picture a description shows that the app does not have', () => {
		expect(refusalWith({ changes: { 'metadata/images/pile-ja.png': undefined } })?.file).toBe('metadata/ja/description.md');
	});

	it("refuses another directory's file that is wrong, at that file", () => {
		expect(refusalWith({ changes: { 'metadata/ja/app-strings.json': jsonBytesOf({ caption: JAPANESE_APP_STRINGS.caption }) } })?.file).toBe('metadata/ja/app-strings.json');
		expect(refusalWith({ changes: { 'metadata/ja/display-strings.json': jsonBytesOf({ app: '石取り', agents: [], config: {}, agentConfigs: [] }) } })?.file).toBe('metadata/ja/display-strings.json');
	});
});
