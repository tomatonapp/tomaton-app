/**
 * The JSON Schema files in `spec/` are generated from the forms `readApp`
 * checks with. These tests check that the files on disk are the generated
 * ones, and that a JSON Schema validator takes and refuses what the forms
 * do, as far as a schema of one file can.
 */
import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { DisplayStrings } from '../src/app/metadata/locale_directory/display_strings.ts';
import { Manifest } from '../src/app/manifest.ts';
import { specFiles } from '../src/spec/generate.ts';
import { MANIFEST } from '../src/test/test_app.ts';

const generated = Effect.runSync(specFiles);
const onDisk = (name: string): string => readFileSync(new URL(`../spec/${name}`, import.meta.url), 'utf8');

const ajv = new Ajv2020({ strict: true, allErrors: true });
const matchesManifestSpec = ajv.compile(JSON.parse(onDisk('manifest.schema.json')));
const matchesDisplayStringsSpec = ajv.compile(JSON.parse(onDisk('display-strings.schema.json')));
const decodesStrictly = (schema: Schema.Top, value: unknown): boolean => Schema.decodeUnknownExit(schema as Schema.Codec<unknown>, { onExcessProperty: 'error' })(value)._tag === 'Success';

describe('the files in spec/', () => {
	it.each(Object.keys(generated))('%s is what `npm run spec` writes', (name) => {
		expect(onDisk(name)).toBe(generated[name]);
	});
});

describe('the manifest spec and the form of a manifest', () => {
	it.each<[string, unknown, boolean]>([
		['a manifest', { ...MANIFEST }, true],
		['several locales sharing a directory', { ...MANIFEST, localeDirectories: { 'en-US': 'en', 'en-GB': 'en', 'zh-TW': 'zh-hant' } }, true],
		['no agents', { ...MANIFEST, agentCount: 0 }, true],
		['another version', { ...MANIFEST, schemaVersion: 2 }, false],
		['a count below 0', { ...MANIFEST, agentCount: -1 }, false],
		['a count that is not whole', { ...MANIFEST, agentCount: 2.5 }, false],
		['no locale', { ...MANIFEST, localeDirectories: {} }, false],
		['a language alone for a locale', { ...MANIFEST, localeDirectories: { en: 'en' } }, false],
		['a directory named images', { ...MANIFEST, localeDirectories: { 'en-US': 'images' } }, false],
		['a default locale directory with capitals', { ...MANIFEST, defaultLocaleDirectory: 'EN' }, false],
		['the old default language', { schemaVersion: 1, agentCount: 3, defaultLanguage: 'en' }, false],
		['a key it does not list', { ...MANIFEST, name: 'Pick Up' }, false],
		['a missing key', { schemaVersion: 1, agentCount: 3 }, false],
	])('agree on %s', (_label, value, isValid) => {
		expect(matchesManifestSpec(value)).toBe(isValid);
		expect(decodesStrictly(Manifest, value)).toBe(isValid);
	});
});

describe('the display strings spec and the form of display strings', () => {
	it.each<[string, unknown, boolean]>([
		['display strings', { app: 'Pick Up', agents: ['Takes the most', 'Takes one', 'Passes'] }, true],
		['no agents', { app: 'Quiet Pond', agents: [] }, true],
		['an empty title', { app: '', agents: [] }, false],
		['a name too long', { app: 'Pick Up', agents: ['x'.repeat(65)] }, false],
		['a name that is not text', { app: 'Pick Up', agents: [3] }, false],
		['a key it does not list', { app: 'Pick Up', agents: [], language: 'en' }, false],
	])('agree on %s', (_label, value, isValid) => {
		expect(matchesDisplayStringsSpec(value)).toBe(isValid);
		expect(decodesStrictly(DisplayStrings, value)).toBe(isValid);
	});
});
