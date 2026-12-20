/** What an app says in each locale directory: the folders of metadata/ against the manifest's map, and each directory's three files put together, the default first. */
import { describe, expect, it } from 'vitest';
import { readLocaleDirectories } from '../locale_directories.ts';
import type { Manifest } from '../app/manifest.ts';
import {
	bytesOf,
	changedApp,
	ENGLISH_DISPLAY_STRINGS,
	ENGLISH_APP_STRINGS,
	ENGLISH_DESCRIPTION,
	JAPANESE_DISPLAY_STRINGS,
	JAPANESE_APP_STRINGS,
	JAPANESE_DESCRIPTION,
	jsonBytesOf,
	MANIFEST,
	refusalOf,
	valueOf,
} from './test_app.ts';

type Changes = Parameters<typeof changedApp>[0];

const directoriesOf = (changes: Changes = {}, manifest: Manifest = MANIFEST) => valueOf(readLocaleDirectories({ files: changedApp(changes), manifest }));
const directoriesRefusalOf = (changes: Changes, manifest: Manifest = MANIFEST) => refusalOf(readLocaleDirectories({ files: changedApp(changes), manifest }));

/** The Japanese directory's three files taken out, and its picture. */
const WITHOUT_JAPANESE: Changes = { ...Object.fromEntries(['display-strings.json', 'app-strings.json', 'description.md'].map((name) => [`metadata/ja/${name}`, undefined])), 'metadata/images/table-ja.png': undefined };

describe('readLocaleDirectories', () => {
	it('reads what the app says in each locale directory, by its name, the default first', () => {
		const { directories } = directoriesOf();
		expect([...directories.keys()]).toEqual(['en', 'ja']);
		expect(directories.get('en')).toEqual({ displayStrings: ENGLISH_DISPLAY_STRINGS, appStrings: ENGLISH_APP_STRINGS, description: ENGLISH_DESCRIPTION });
		expect(directories.get('ja')).toEqual({ displayStrings: JAPANESE_DISPLAY_STRINGS, appStrings: JAPANESE_APP_STRINGS, description: JAPANESE_DESCRIPTION });
	});

	it('puts the default locale directory first, whatever its name', () => {
		expect([...directoriesOf({}, { ...MANIFEST, defaultLocaleDirectory: 'ja' }).directories.keys()]).toEqual(['ja', 'en']);
	});

	it("hands a directory with no display strings or app strings of its own the default locale directory's", () => {
		const japanese = directoriesOf({ 'metadata/ja/display-strings.json': undefined, 'metadata/ja/app-strings.json': undefined }).directories.get('ja');
		expect(japanese).toEqual({ displayStrings: ENGLISH_DISPLAY_STRINGS, appStrings: ENGLISH_APP_STRINGS, description: JAPANESE_DESCRIPTION });
	});

	it('hands every directory an empty object when the app has no app strings', () => {
		const { directories } = directoriesOf({ 'metadata/en/app-strings.json': undefined, 'metadata/ja/app-strings.json': undefined });
		expect([...directories.values()].map(({ appStrings }) => appStrings)).toEqual([{}, {}]);
	});

	it('takes an app with one locale directory, for any number of locales', () => {
		const manifest: Manifest = { ...MANIFEST, localeDirectories: { 'en-US': 'en', 'en-GB': 'en', 'en-AU': 'en' } };
		expect([...directoriesOf(WITHOUT_JAPANESE, manifest).directories.keys()]).toEqual(['en']);
	});

	it('takes a directory with any name the manifest gives it', () => {
		const manifest: Manifest = { ...MANIFEST, localeDirectories: { 'en-US': 'en', 'zh-TW': 'zh-hant', 'zh-HK': 'zh-hant' } };
		const files: Changes = { ...WITHOUT_JAPANESE, 'metadata/zh-hant/description.md': bytesOf('# 文字狼\n') };
		expect([...directoriesOf(files, manifest).directories.keys()]).toEqual(['en', 'zh-hant']);
	});

	it('refuses a directory the manifest names that the app does not have, saying which locales are mapped to it', () => {
		expect(directoriesRefusalOf(WITHOUT_JAPANESE)).toEqual({ file: 'metadata/ja/', reasons: [{ path: '', message: 'is missing: the manifest maps ja-JP to it' }] });
		expect(directoriesRefusalOf({}, { ...MANIFEST, localeDirectories: { ...MANIFEST.localeDirectories, 'fr-FR': 'fr', 'fr-CA': 'fr' } })).toEqual({
			file: 'metadata/fr/',
			reasons: [{ path: '', message: 'is missing: the manifest maps fr-CA, fr-FR to it' }],
		});
	});

	it('refuses a directory the app has that the manifest does not name', () => {
		expect(directoriesRefusalOf({}, { ...MANIFEST, localeDirectories: { 'en-US': 'en' } })).toEqual({
			file: 'metadata/ja/',
			reasons: [{ path: '', message: 'is a locale directory the manifest does not name: every folder of metadata/ but images/ and agent-icons/ is the directory of a locale of localeDirectories' }],
		});
	});

	it("refuses an app without the default locale directory's display strings", () => {
		expect(directoriesRefusalOf({ 'metadata/en/display-strings.json': undefined })?.file).toBe('metadata/en/display-strings.json');
	});

	it('refuses a directory without its description', () => {
		expect(directoriesRefusalOf({ 'metadata/ja/description.md': undefined })).toEqual({ file: 'metadata/ja/description.md', reasons: [{ path: '', message: 'is missing' }] });
	});

	it('refuses a picture a description shows that the app does not have', () => {
		expect(directoriesRefusalOf({ 'metadata/images/table-ja.png': undefined })?.file).toBe('metadata/ja/description.md');
	});

	it('gives the pictures every description shows', () => {
		expect([...directoriesOf().picturesShown].sort()).toEqual(['metadata/images/table-ja.png', 'metadata/images/table.png']);
	});

	it("refuses a directory's file that its validator refuses, at that file", () => {
		expect(directoriesRefusalOf({ 'metadata/ja/app-strings.json': jsonBytesOf({ caption: JAPANESE_APP_STRINGS.caption }) })?.file).toBe('metadata/ja/app-strings.json');
		expect(directoriesRefusalOf({ 'metadata/ja/display-strings.json': jsonBytesOf({ app: 'ピックアップ', agents: [] }) })?.file).toBe('metadata/ja/display-strings.json');
	});
});
