/**
 * The text of the generated spec files. That the files on disk are the
 * generated ones, and what a JSON Schema validator makes of them, is tested
 * in `tomaton-app/test/spec.test.ts`.
 */
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { APP_SCHEMA_VERSION } from '../../app/manifest.ts';
import { specFiles } from '../generate.ts';
import { APP_LIMITS } from '../../limits.ts';

const files = Effect.runSync(specFiles);
const manifest = JSON.parse(files['manifest.schema.json'] ?? '');
const displayStrings = JSON.parse(files['display-strings.schema.json'] ?? '');

describe('specFiles', () => {
	it('gives the two files of the spec, by name', () => {
		expect(Object.keys(files)).toEqual(['manifest.schema.json', 'display-strings.schema.json']);
	});

	it('gives the same text every time, so a file changes only when a form does', () => {
		expect(Effect.runSync(specFiles)).toEqual(files);
	});

	it.each(Object.entries(files))('%s is JSON indented with tabs, ending in one newline', (_name, text) => {
		expect(text).toBe(`${JSON.stringify(JSON.parse(text), null, '\t')}\n`);
	});

	it.each([manifest, displayStrings])('each says which JSON Schema it is written in, has an `$id` that is its file name, a title and a description', (document) => {
		expect(document.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
		expect(Object.keys(files)).toContain(document.$id);
		expect(document.title).not.toBe('');
		expect(document.description).not.toBe('');
	});

	it.each([manifest, displayStrings])('each describes every key flat, with no allOf left by the generator, and refuses a key it does not list', (document) => {
		expect(document.additionalProperties).toBe(false);
		for (const [key, property] of Object.entries<Record<string, unknown>>(document.properties)) {
			expect(property.description, key).toEqual(expect.any(String));
			expect(property.allOf, key).toBeUndefined();
		}
	});
});

describe('the manifest spec', () => {
	it('says the version, a whole number of agents from 0, a map from locale to directory, and the default locale directory', () => {
		const directory = { type: 'string', pattern: '^(?!(?:images|agent-icons)$)[a-z0-9-]+$' };
		expect(manifest.required).toEqual(['schemaVersion', 'agentCount', 'localeDirectories', 'defaultLocaleDirectory']);
		expect(manifest.properties.schemaVersion.enum).toEqual([APP_SCHEMA_VERSION]);
		expect(manifest.properties.agentCount).toMatchObject({ type: 'integer', minimum: 0 });
		expect(manifest.properties.localeDirectories).toMatchObject({
			type: 'object',
			additionalProperties: directory,
			propertyNames: { type: 'string', pattern: '^[a-z]{2}-[A-Z]{2}$' },
			minProperties: 1,
			maxProperties: APP_LIMITS.manifest.maxLocales,
		});
		expect(manifest.properties.defaultLocaleDirectory).toMatchObject(directory);
	});
});

describe('the display strings spec', () => {
	it(`says the title and a list of names, each of 1 to ${APP_LIMITS.displayStrings.maxNameLength} characters`, () => {
		const name = { type: 'string', minLength: 1, maxLength: APP_LIMITS.displayStrings.maxNameLength };
		expect(displayStrings.required).toEqual(['app', 'agents']);
		expect(displayStrings.properties.app).toMatchObject(name);
		expect(displayStrings.properties.agents).toMatchObject({ type: 'array', items: name });
	});
});
