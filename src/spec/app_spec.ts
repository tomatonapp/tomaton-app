/**
 * The specs of the two files of every app that have a fixed form,
 * `manifest.json` and `display-strings.json`: JSON Schemas, made of the forms
 * the checks read them by. The app strings have none, since their form is each
 * app's own.
 */
import { Schema } from 'effect';
import { Manifest } from '../manifest/manifest.ts';
import { DisplayStrings } from '../metadata/locale_directory/display_strings.ts';

type JsonSchema = Readonly<Record<string, unknown>>;

/** Puts each key's description in its schema, where the generator leaves it beside it, as `{ ...schema, "allOf": [{ "description": ... }] }`. */
const flattenDescriptions = (node: unknown): unknown => {
	if (Array.isArray(node)) {
		return node.map(flattenDescriptions);
	}
	if (typeof node !== 'object' || node === null) {
		return node;
	}
	const { allOf, ...others } = Object.fromEntries(Object.entries(node).map(([key, value]) => [key, flattenDescriptions(value)]));
	if (allOf === undefined) {
		return others;
	}
	const parts = allOf as ReadonlyArray<JsonSchema>;
	const areOnlyDescriptions = parts.every((part) => Object.keys(part).every((key) => key === 'description')) && !('description' in others);
	return areOnlyDescriptions ? Object.assign(others, ...parts) : { ...others, allOf };
};

const makeSpec = ({ form, fileName }: { readonly form: Schema.Top; readonly fileName: string }): JsonSchema => {
	const { schema: { title, description, ...others }, definitions } = Schema.toJsonSchemaDocument(form, { onExcessProperty: 'error' });
	const $defs = Object.keys(definitions).length > 0 ? { $defs: definitions } : {};
	return flattenDescriptions({ $schema: 'https://json-schema.org/draft/2020-12/schema', $id: fileName, title, description, ...others, ...$defs }) as JsonSchema;
};

/** The JSON Schema of `manifest.json`. */
export const makeManifestSpec = (): JsonSchema => makeSpec({ form: Manifest, fileName: 'manifest.schema.json' });

/** The JSON Schema of a locale directory's `display-strings.json`. */
export const makeDisplayStringsSpec = (): JsonSchema => makeSpec({ form: DisplayStrings, fileName: 'display-strings.schema.json' });
