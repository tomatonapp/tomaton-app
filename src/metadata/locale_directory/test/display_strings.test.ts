import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { changedApp, jsonBytesOf, MANIFEST, refusalOrNone } from '../../../test/making.ts';
import { checkDefaultDisplayStrings, checkOtherDisplayStrings, DISPLAY_STRINGS_FILE, DisplayStrings, displayStringsFileOf } from '../display_strings.ts';
import { APP_LIMITS } from '../../../app/limits.ts';

const isDisplayStrings = Schema.is(DisplayStrings);

describe('DisplayStrings', () => {
	it("takes the app's title and the name of each agent", () => {
		expect(isDisplayStrings({ app: 'Stones', agents: ['Takes the most', 'Takes one', 'Passes'] })).toBe(true);
		expect(isDisplayStrings({ app: 'Quiet Pond', agents: [] })).toBe(true);
	});

	it(`takes names of 1 to ${APP_LIMITS.displayStrings.maxNameLength} characters`, () => {
		const longest = 'x'.repeat(APP_LIMITS.displayStrings.maxNameLength);
		expect(isDisplayStrings({ app: longest, agents: [longest] })).toBe(true);
		expect(isDisplayStrings({ app: `${longest}x`, agents: [] })).toBe(false);
		expect(isDisplayStrings({ app: '', agents: [] })).toBe(false);
		expect(isDisplayStrings({ app: 'Stones', agents: [''] })).toBe(false);
	});

	it('refuses a file without the title or the names', () => {
		expect(isDisplayStrings({ app: 'Stones' })).toBe(false);
		expect(isDisplayStrings({ agents: [] })).toBe(false);
		expect(isDisplayStrings({ app: 'Stones', agents: 'Takes one' })).toBe(false);
	});

	it('describes every key, for the spec', () => {
		for (const [key, field] of Object.entries(DisplayStrings.fields)) {
			expect(field.ast.context?.annotations?.description, key).toBeTruthy();
		}
	});
});

describe('DISPLAY_STRINGS_FILE', () => {
	it('is where the display strings of a locale directory are', () => {
		expect(DISPLAY_STRINGS_FILE.exec('metadata/ja/display-strings.json')?.[1]).toBe('ja');
	});
});

describe('checkDefaultDisplayStrings', () => {
	it("takes the default locale directory's display strings", () => {
		expect(refusalOrNone(checkDefaultDisplayStrings({ files: changedApp(), manifest: MANIFEST }))).toBeUndefined();
	});

	it('refuses an app without them, which are required', () => {
		expect(refusalOrNone(checkDefaultDisplayStrings({ files: changedApp({ 'metadata/en/display-strings.json': undefined }), manifest: MANIFEST }))).toEqual({
			file: 'metadata/en/display-strings.json',
			mistakes: [{ path: '', message: 'is missing: the manifest says "en" is the default locale directory, whose display strings are required' }],
		});
	});

	it('refuses display strings with another number of names than there are agents', () => {
		const files = changedApp({ 'metadata/en/display-strings.json': jsonBytesOf({ app: 'Stones', agents: ['Takes the most'] }) });
		expect(refusalOrNone(checkDefaultDisplayStrings({ files, manifest: MANIFEST }))?.mistakes).toEqual([
			{ path: 'agents', message: 'has 1 name, and the manifest counts 2 agents, each with its name in the order of their numbers' },
		]);
	});

	it('refuses display strings that do not have their form, saying everything wrong', () => {
		const files = changedApp({ 'metadata/en/display-strings.json': jsonBytesOf({ title: 'Stones', agents: [] }) });
		expect(refusalOrNone(checkDefaultDisplayStrings({ files, manifest: MANIFEST }))?.mistakes.map(({ path }) => path)).toEqual(['title', 'app']);
	});
});

describe('checkOtherDisplayStrings', () => {
	it("takes another locale directory's own, and one that has none", () => {
		expect(refusalOrNone(checkOtherDisplayStrings({ files: changedApp(), directory: 'ja', agentCount: MANIFEST.agentCount }))).toBeUndefined();
		expect(refusalOrNone(checkOtherDisplayStrings({ files: changedApp(), directory: 'fr', agentCount: MANIFEST.agentCount }))).toBeUndefined();
	});

	it('refuses its own when they do not name every agent', () => {
		const files = changedApp({ 'metadata/ja/display-strings.json': jsonBytesOf({ app: '石取り', agents: ['多く取る'] }) });
		expect(refusalOrNone(checkOtherDisplayStrings({ files, directory: 'ja', agentCount: MANIFEST.agentCount }))?.file).toBe('metadata/ja/display-strings.json');
	});
});

it('gives where the display strings of a locale directory are', () => {
	expect(DISPLAY_STRINGS_FILE.exec(displayStringsFileOf('ja'))?.[1]).toBe('ja');
});
