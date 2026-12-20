/** The validator of `metadata/<directory>/display-strings.json`: its form, a name for each agent, and which locale directory must have it. */
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { changedApp, ENGLISH_DISPLAY_STRINGS, JAPANESE_DISPLAY_STRINGS, jsonBytesOf, MANIFEST, refusalOf, validApp, valueOf } from '../../../../test/test_app.ts';
import { DISPLAY_STRINGS_FILE, DisplayStrings, displayStringsFileOf, readDefaultDisplayStrings, readOtherDisplayStrings } from '../display_strings.ts';
import { APP_LIMITS } from '../../../../limits.ts';

const isDisplayStrings = Schema.is(DisplayStrings);

describe('DisplayStrings', () => {
	it("takes the app's title and the name of each agent", () => {
		expect(isDisplayStrings({ app: 'Pick Up', agents: ['Takes the most', 'Takes one', 'Passes'] })).toBe(true);
		expect(isDisplayStrings({ app: 'Quiet Pond', agents: [] })).toBe(true);
	});

	it(`takes names of 1 to ${APP_LIMITS.displayStrings.maxNameLength} characters, as an app's and an agent's name in their JSON`, () => {
		const longest = 'x'.repeat(APP_LIMITS.displayStrings.maxNameLength);
		expect(isDisplayStrings({ app: longest, agents: [longest] })).toBe(true);
		expect(isDisplayStrings({ app: `${longest}x`, agents: [] })).toBe(false);
		expect(isDisplayStrings({ app: '', agents: [] })).toBe(false);
		expect(isDisplayStrings({ app: 'Pick Up', agents: [''] })).toBe(false);
	});

	it('refuses a file without the title or the names', () => {
		expect(isDisplayStrings({ app: 'Pick Up' })).toBe(false);
		expect(isDisplayStrings({ agents: [] })).toBe(false);
		expect(isDisplayStrings({ app: 'Pick Up', agents: 'Takes one' })).toBe(false);
	});

	it('describes every key, for the spec', () => {
		for (const [key, field] of Object.entries(DisplayStrings.fields)) {
			expect(field.ast.context?.annotations?.description, key).toBeTruthy();
		}
	});
});

describe('DISPLAY_STRINGS_FILE and displayStringsFileOf', () => {
	it('are where the display strings of a locale directory are', () => {
		expect(displayStringsFileOf('ja')).toBe('metadata/ja/display-strings.json');
		expect(DISPLAY_STRINGS_FILE.exec('metadata/ja/display-strings.json')?.[1]).toBe('ja');
	});
});

describe('readDefaultDisplayStrings', () => {
	it("reads the default locale directory's display strings", () => {
		expect(valueOf(readDefaultDisplayStrings({ files: validApp(), manifest: MANIFEST }))).toEqual(ENGLISH_DISPLAY_STRINGS);
	});

	it('refuses an app without them, which are required', () => {
		expect(refusalOf(readDefaultDisplayStrings({ files: changedApp({ 'metadata/en/display-strings.json': undefined }), manifest: MANIFEST }))).toEqual({
			file: 'metadata/en/display-strings.json',
			reasons: [{ path: '', message: 'is missing: the manifest says "en" is the default locale directory, whose display strings are required' }],
		});
	});

	it('refuses display strings with another number of names than the manifest counts agents', () => {
		const files = changedApp({ 'metadata/en/display-strings.json': jsonBytesOf({ app: 'Pick Up', agents: ['Takes the most'] }) });
		expect(refusalOf(readDefaultDisplayStrings({ files, manifest: MANIFEST }))?.reasons).toEqual([
			{ path: 'agents', message: 'has 1 name, and the manifest counts 2 agents, each with its name in the order of their numbers' },
		]);
	});

	it('refuses display strings that do not have their form, saying everything wrong', () => {
		const files = changedApp({ 'metadata/en/display-strings.json': jsonBytesOf({ title: 'Pick Up', agents: [] }) });
		expect(refusalOf(readDefaultDisplayStrings({ files, manifest: MANIFEST }))?.reasons.map(({ path }) => path)).toEqual(['title', 'app']);
	});
});

describe('readOtherDisplayStrings', () => {
	it("reads another locale directory's own, or hands it the default locale directory's when it has none", () => {
		expect(valueOf(readOtherDisplayStrings({ files: validApp(), manifest: MANIFEST, directory: 'ja', defaultStrings: ENGLISH_DISPLAY_STRINGS }))).toEqual(JAPANESE_DISPLAY_STRINGS);
		expect(valueOf(readOtherDisplayStrings({ files: validApp(), manifest: MANIFEST, directory: 'fr', defaultStrings: ENGLISH_DISPLAY_STRINGS }))).toEqual(ENGLISH_DISPLAY_STRINGS);
	});

	it('refuses its own when they do not name every agent', () => {
		const files = changedApp({ 'metadata/ja/display-strings.json': jsonBytesOf({ app: 'ピックアップ', agents: ['多く取る'] }) });
		expect(refusalOf(readOtherDisplayStrings({ files, manifest: MANIFEST, directory: 'ja', defaultStrings: ENGLISH_DISPLAY_STRINGS }))?.file).toBe('metadata/ja/display-strings.json');
	});
});
