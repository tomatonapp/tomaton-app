/**
 * The JSON Schema files of an app's two files that have a fixed form,
 * `manifest.json` and `display-strings.json`, generated from the same
 * definitions `readApp` checks with. The app strings have none: their
 * form is each app's own. A JSON Schema of one file cannot say what needs
 * the rest of the app, such as that `agents` has as many names as the
 * manifest counts agents; the description of each says it in words.
 */
import { Effect, Schema } from 'effect';
import { DisplayStrings } from '../app/metadata/locale_directory/display_strings.ts';
import { Manifest } from '../app/manifest.ts';

const JSON_SCHEMA_DRAFT = 'https://json-schema.org/draft/2020-12/schema';

/** Writes flat each key's description, which the generator puts beside its schema as `{ ...schema, "allOf": [{ "description": ... }] }`: it means the same, and is easier to read. */
const flattenDescriptions = (node: unknown): unknown => {
	if (Array.isArray(node)) {
		return node.map(flattenDescriptions);
	}
	if (typeof node !== 'object' || node === null) {
		return node;
	}
	const { allOf, ...rest } = Object.fromEntries(Object.entries(node).map(([key, value]) => [key, flattenDescriptions(value)]));
	const parts = (allOf ?? []) as ReadonlyArray<Record<string, unknown>>;
	const isOnlyDescriptions = parts.every((part) => Object.keys(part).every((key) => key === 'description')) && !('description' in rest);
	if (allOf === undefined) {
		return rest;
	}
	return isOnlyDescriptions ? Object.assign(rest, ...parts) : { ...rest, allOf };
};

/** The JSON Schema of `schema` as the text of its file, whose `$id` is `fileName`. */
const specTextOf = ({ schema, fileName }: { readonly schema: Schema.Top; readonly fileName: string }): string => {
	const { schema: document, definitions } = Schema.toJsonSchemaDocument(schema, { onExcessProperty: 'error' });
	const { title, description, ...shape } = document;
	const spec = { $schema: JSON_SCHEMA_DRAFT, $id: fileName, title, description, ...shape, ...(Object.keys(definitions).length > 0 ? { $defs: definitions } : {}) };
	return `${JSON.stringify(flattenDescriptions(spec), null, '\t')}\n`;
};

/** The text of each file of `tomaton-app/spec/`, by its name. */
export const specFiles = Effect.sync(
	(): Readonly<Record<string, string>> => ({
		'manifest.schema.json': specTextOf({ schema: Manifest, fileName: 'manifest.schema.json' }),
		'display-strings.schema.json': specTextOf({ schema: DisplayStrings, fileName: 'display-strings.schema.json' }),
	}),
);
