import { Effect } from 'effect';
import { expect, it } from 'vitest';
import type { Manifest } from '../../manifest/manifest.ts';
import {
	bytesOf,
	changedApp,
	ENGLISH_APP_STRINGS,
	ENGLISH_DESCRIPTION,
	ENGLISH_DISPLAY_STRINGS,
	JAPANESE_APP_STRINGS,
	JAPANESE_DESCRIPTION,
	JAPANESE_DISPLAY_STRINGS,
	MANIFEST,
} from '../../test/test_app.ts';
import { readLocaleDirectories } from '../read_locale_directories.ts';

type Changes = Parameters<typeof changedApp>[0];
const read = ({ changes = {}, manifest = MANIFEST }: { readonly changes?: Changes; readonly manifest?: Manifest } = {}) =>
	Effect.runSync(readLocaleDirectories({ files: changedApp(changes), manifest }));

it('gives what the app says in each locale directory, by its name, the default first', () => {
	const directories = read();
	expect([...directories.keys()]).toEqual(['en', 'ja']);
	expect(directories.get('en')).toEqual({ displayStrings: ENGLISH_DISPLAY_STRINGS, appStrings: ENGLISH_APP_STRINGS, description: ENGLISH_DESCRIPTION });
	expect(directories.get('ja')).toEqual({ displayStrings: JAPANESE_DISPLAY_STRINGS, appStrings: JAPANESE_APP_STRINGS, description: JAPANESE_DESCRIPTION });
	expect([...read({ manifest: { ...MANIFEST, defaultLocaleDirectory: 'ja' } }).keys()]).toEqual(['ja', 'en']);
});

it("gives the default locale directory's display strings and app strings for a directory with none of its own", () => {
	const directories = read({ changes: { 'metadata/ja/display-strings.json': undefined, 'metadata/ja/app-strings.json': undefined } });
	expect(directories.get('ja')).toEqual({ displayStrings: ENGLISH_DISPLAY_STRINGS, appStrings: ENGLISH_APP_STRINGS, description: JAPANESE_DESCRIPTION });
});

it('gives an empty object for the app strings of an app that has none', () => {
	const directories = read({ changes: { 'metadata/en/app-strings.json': undefined, 'metadata/ja/app-strings.json': undefined } });
	expect([...directories.values()].map(({ appStrings }) => appStrings)).toEqual([{}, {}]);
});

it('fails for a file that cannot be read', () => {
	const failure = Effect.runSync(Effect.flip(readLocaleDirectories({ files: changedApp({ 'metadata/ja/display-strings.json': bytesOf('{') }), manifest: MANIFEST })));
	expect(failure.file).toBe('metadata/ja/display-strings.json');
});
