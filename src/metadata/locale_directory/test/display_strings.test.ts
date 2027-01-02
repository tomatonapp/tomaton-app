import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { changedApp, jsonBytesOf, MANIFEST, NO_CONFIG_FIELDS, refusalOrNone } from '../../../test/making.ts';
import { checkDefaultDisplayStrings, checkOtherDisplayStrings, DISPLAY_STRINGS_FILE, DisplayStrings, displayStringsFileOf } from '../display_strings.ts';
import type { ConfigFieldsOfApp } from '../../../schema/shared/config/read_config_fields.ts';
import { APP_LIMITS } from '../../../app/limits.ts';

const isDisplayStrings = Schema.is(DisplayStrings);
/** The names of no `Config`. */
const NO_NAMES = { config: {}, agentConfigs: [] };

describe('DisplayStrings', () => {
	it("takes the app's title and the name of each agent", () => {
		expect(isDisplayStrings({ app: 'Stones', agents: ['Takes the most', 'Takes one', 'Passes'], ...NO_NAMES })).toBe(true);
		expect(isDisplayStrings({ app: 'Quiet Pond', agents: [], ...NO_NAMES })).toBe(true);
	});

	it(`takes names of 1 to ${APP_LIMITS.displayStrings.maxNameLength} characters`, () => {
		const longest = 'x'.repeat(APP_LIMITS.displayStrings.maxNameLength);
		expect(isDisplayStrings({ app: longest, agents: [longest], ...NO_NAMES })).toBe(true);
		expect(isDisplayStrings({ app: `${longest}x`, agents: [], ...NO_NAMES })).toBe(false);
		expect(isDisplayStrings({ app: '', agents: [], ...NO_NAMES })).toBe(false);
		expect(isDisplayStrings({ app: 'Stones', agents: [''], ...NO_NAMES })).toBe(false);
	});

	it('refuses a file without the title or the names', () => {
		expect(isDisplayStrings({ app: 'Stones', ...NO_NAMES })).toBe(false);
		expect(isDisplayStrings({ agents: [], ...NO_NAMES })).toBe(false);
		expect(isDisplayStrings({ app: 'Stones', agents: 'Takes one', ...NO_NAMES })).toBe(false);
	});

	it('takes the names of the fields of each config, and of the values of a choice', () => {
		const names = { app: 'Stones', agents: ['Takes one'], config: { pile: { name: 'The pile', values: { small: 'Small' } }, isOpen: { name: 'Open' } }, agentConfigs: [{ depth: { name: 'Looks ahead' } }] };
		expect(isDisplayStrings(names)).toBe(true);
		expect(isDisplayStrings({ app: 'Stones', agents: [] })).toBe(false);
		expect(isDisplayStrings({ ...names, config: { pile: {} } })).toBe(false);
		expect(isDisplayStrings({ ...names, config: { pile: { name: '' } } })).toBe(false);
		expect(isDisplayStrings({ ...names, config: { pile: { name: 'The pile', values: { small: '' } } } })).toBe(false);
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
		expect(refusalOrNone(checkDefaultDisplayStrings({ files: changedApp(), manifest: MANIFEST, configFields: NO_CONFIG_FIELDS }))).toBeUndefined();
	});

	it('refuses an app without them, which are required', () => {
		expect(refusalOrNone(checkDefaultDisplayStrings({ files: changedApp({ 'metadata/en/display-strings.json': undefined }), manifest: MANIFEST, configFields: NO_CONFIG_FIELDS }))).toEqual({
			file: 'metadata/en/display-strings.json',
			mistakes: [{ path: '', message: 'is missing: the manifest says "en" is the default locale directory, whose display strings are required' }],
		});
	});

	it('refuses display strings with another number of names than there are agents', () => {
		const files = changedApp({ 'metadata/en/display-strings.json': jsonBytesOf({ app: 'Stones', agents: ['Takes the most'], config: {}, agentConfigs: [{}] }) });
		expect(refusalOrNone(checkDefaultDisplayStrings({ files, manifest: MANIFEST, configFields: NO_CONFIG_FIELDS }))?.mistakes).toEqual([
			{ path: 'agents', message: 'has 1 name, and the manifest counts 2 agents, each with its name in the order of their numbers' },
			{ path: 'agentConfigs', message: 'is of 1 agent, and the manifest counts 2 agents, each with the names of its Config in the order of their numbers' },
		]);
	});

	it('refuses display strings that do not have their form, saying everything wrong', () => {
		const files = changedApp({ 'metadata/en/display-strings.json': jsonBytesOf({ title: 'Stones', agents: [], ...NO_NAMES }) });
		expect(refusalOrNone(checkDefaultDisplayStrings({ files, manifest: MANIFEST, configFields: NO_CONFIG_FIELDS }))?.mistakes.map(({ path }) => path)).toEqual(['title', 'app']);
	});
});

describe('the names of each config', () => {
	const configFields: ConfigFieldsOfApp = {
		config: [{ name: 'pile', kind: 'string', values: ['small', 'large'] }, { name: 'isOpen', kind: 'boolean' }],
		agentConfigs: [[], [{ name: 'depth', kind: 'integer', minimum: 1, maximum: 3 }]],
	};
	const named = {
		app: 'Stones',
		agents: ['One', 'Another'],
		config: { pile: { name: 'The pile', values: { small: 'Small', large: 'Large' } }, isOpen: { name: 'Open' } },
		agentConfigs: [{}, { depth: { name: 'Looks ahead' } }],
	};
	const mistakesOf = (displayStrings: object) =>
		refusalOrNone(checkDefaultDisplayStrings({ files: changedApp({ 'metadata/en/display-strings.json': jsonBytesOf(displayStrings) }), manifest: MANIFEST, configFields }))?.mistakes;

	it('are taken when they are of exactly its fields and values', () => {
		expect(mistakesOf(named)).toBeUndefined();
	});

	it('are refused with one left out or one too many, in those of the app and of an agent', () => {
		expect(mistakesOf({ ...named, config: { pile: named.config.pile }, agentConfigs: [{ depth: { name: 'Looks ahead' } }, {}] })?.map(({ path }) => path)).toEqual(['config.isOpen', 'agentConfigs.0.depth', 'agentConfigs.1.depth']);
	});
});

describe('checkOtherDisplayStrings', () => {
	it("takes another locale directory's own, and one that has none", () => {
		expect(refusalOrNone(checkOtherDisplayStrings({ files: changedApp(), directory: 'ja', configFields: NO_CONFIG_FIELDS }))).toBeUndefined();
		expect(refusalOrNone(checkOtherDisplayStrings({ files: changedApp(), directory: 'fr', configFields: NO_CONFIG_FIELDS }))).toBeUndefined();
	});

	it('refuses its own when they do not name every agent', () => {
		const files = changedApp({ 'metadata/ja/display-strings.json': jsonBytesOf({ app: '石取り', agents: ['多く取る'], config: {}, agentConfigs: [{}, {}] }) });
		expect(refusalOrNone(checkOtherDisplayStrings({ files, directory: 'ja', configFields: NO_CONFIG_FIELDS }))?.file).toBe('metadata/ja/display-strings.json');
	});
});

it('gives where the display strings of a locale directory are', () => {
	expect(DISPLAY_STRINGS_FILE.exec(displayStringsFileOf('ja'))?.[1]).toBe('ja');
});
