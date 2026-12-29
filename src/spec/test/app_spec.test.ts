import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { APP_LIMITS } from '../../app/limits.ts';
import { exampleApp } from '../../schema/sync/test/making.ts';
import { MANIFEST } from '../../test/making.ts';
import { makeDisplayStringsSpec, makeManifestSpec } from '../app_spec.ts';

const manifest: any = makeManifestSpec();
const displayStrings: any = makeDisplayStringsSpec();
const takesManifest = new Ajv2020().compile(manifest);
const takesDisplayStrings = new Ajv2020().compile(displayStrings);
const exampleJson = (file: string) => JSON.parse(new TextDecoder().decode(exampleApp().get(file)));

describe.each([
	['manifest.schema.json', manifest],
	['display-strings.schema.json', displayStrings],
])('%s', (name, spec) => {
	it('is in spec/ as the code gives it: `npm run spec` writes it again', () => {
		expect(JSON.parse(readFileSync(new URL(`../../../spec/${name}`, import.meta.url), 'utf8'))).toEqual(spec);
	});

	it('says what it is written in, its name, a title and a description', () => {
		expect(spec).toMatchObject({ $schema: 'https://json-schema.org/draft/2020-12/schema', $id: name, title: expect.stringMatching(/./), description: expect.stringMatching(/./) });
	});

	it('describes every key flat, and takes no other', () => {
		expect(spec.additionalProperties).toBe(false);
		for (const [key, property] of Object.entries<any>(spec.properties)) {
			expect(property.description, key).toEqual(expect.any(String));
			expect(property.allOf, key).toBeUndefined();
		}
	});
});

it('takes the example', () => {
	expect(takesManifest(exampleJson('manifest.json'))).toBe(true);
	expect(takesDisplayStrings(exampleJson('metadata/en/display-strings.json'))).toBe(true);
});

it.each([
	['another version', { schemaVersion: 1 }],
	['another type', { type: 'async' }],
	['no actor', { actors: { min: 0, max: 2 } }],
	['more than 100 actors', { actors: { min: 1, max: 101 } }],
	['no number of agents', { agentCount: undefined }],
	['no agent', { agentCount: 0 }],
	['a number of agents that is not whole', { agentCount: 1.5 }],
	['more than 100 agents', { agentCount: 101 }],
	['a number of agents in a string', { agentCount: '2' }],
	['no locale', { localeDirectories: {} }],
	['a language alone for a locale', { localeDirectories: { en: 'en' } }],
	['a directory named images', { defaultLocaleDirectory: 'images' }],
])('refuses a manifest with %s', (_, change) => {
	// Written as JSON and read again, so that a key that is `undefined` is left out.
	expect(takesManifest(JSON.parse(JSON.stringify({ ...MANIFEST, ...change })))).toBe(false);
});

it('says how many locales a manifest may map, and how long a name may be', () => {
	expect(manifest.properties.localeDirectories.maxProperties).toBe(APP_LIMITS.manifest.maxLocales);
	const longest = 'x'.repeat(APP_LIMITS.displayStrings.maxNameLength);
	expect(takesDisplayStrings({ app: longest, agents: [longest] })).toBe(true);
	expect(takesDisplayStrings({ app: `${longest}x`, agents: [] })).toBe(false);
	expect(takesDisplayStrings({ app: 'Stones', agents: [''] })).toBe(false);
});
