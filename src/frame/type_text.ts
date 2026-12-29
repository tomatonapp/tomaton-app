/**
 * The types of a tomaton's `$defs`, and an app's strings, written as TypeScript
 * types: what `frontend_types.ts` puts together into the file an app's
 * frontend is written against.
 */
import type { CelObjectSchema, CelValueSchema, TomatonDefinition } from '@tomatonapp/tomaton';
import type { AppText } from '../metadata/locale_directory/app_strings.ts';

/** The objects of a definition's `$defs`, by name. */
export type NamedObjects = TomatonDefinition['$defs'];

/** One tab for each level of `depth`. */
const indentOf = (depth: number): string => '\t'.repeat(depth);

/** A key as a TypeScript type writes it: as it is when it is a name, and quoted otherwise. */
export const toPropertyKey = (key: string): string => (/^[A-Za-z_$][A-Za-z0-9_$]*$/u.test(key) ? key : JSON.stringify(key));

/** A description as a comment above a field, at `depth`, on one line; nothing when there is none. The end of a comment inside it would end this one, so it is broken up. */
const commentOf = ({ description = '', depth }: { readonly description: string | undefined; readonly depth: number }): string => {
	const line = description.trim().replaceAll(/\s*[\n\r\u2028\u2029]\s*/gu, ' ').replaceAll('*/', '* /');
	return line === '' ? '' : `${indentOf(depth)}/** ${line} */\n`;
};

/** One field of an object type: its key, its type as text, and what it is. */
export interface FieldText {
	readonly key: string;
	readonly text: string;
	readonly description?: string | undefined;
}

/** The fields of an object type, each on its own line one level deeper than `depth`, between braces; a record of nothing for none. */
export const toObjectText = ({ fields, depth }: { readonly fields: ReadonlyArray<FieldText>; readonly depth: number }): string => {
	if (fields.length === 0) {
		return 'Readonly<Record<string, never>>';
	}
	const lines = fields.map(({ key, text, description }) => `${commentOf({ description, depth: depth + 1 })}${indentOf(depth + 1)}readonly ${toPropertyKey(key)}: ${text};`);
	return `{\n${lines.join('\n')}\n${indentOf(depth)}}`;
};

/** The object that `ref` (`#/$defs/<name>`) points to among `defs`. Throws for one that is not there, which the tomaton has refused before. */
const referredObject = ({ ref, defs }: { readonly ref: string; readonly defs: NamedObjects }): CelObjectSchema => {
	const object = defs[ref.slice('#/$defs/'.length)];
	if (object === undefined) {
		throw new Error(`${ref} refers to no type of the tomaton's $defs`);
	}
	return object;
};

/** The union of the texts of an `enum`, each as JSON writes it. */
const toUnionText = (words: ReadonlyArray<string>): string => words.map((word) => JSON.stringify(word)).join(' | ');

/** The type of a list, whose items stand in brackets when they are a union. */
const toListText = ({ items, defs, depth }: { readonly items: CelValueSchema; readonly defs: NamedObjects; readonly depth: number }): string => {
	const text = toTypeText({ schema: items, defs, depth });
	const isUnion = 'enum' in items && items.enum !== undefined;
	return `ReadonlyArray<${isUnion ? `(${text})` : text}>`;
};

/**
 * The TypeScript type of a type of a tomaton, written to stand at `depth` (the
 * indentation of the line it starts on). An object is written out in place, not
 * named, so that the names of a tomaton's `$defs` cannot meet the names of the
 * file (a tomaton may name one `Actor`, as the file does); none may contain
 * itself, so writing it out ends.
 */
export const toTypeText = ({ schema, defs, depth }: { readonly schema: CelValueSchema; readonly defs: NamedObjects; readonly depth: number }): string => {
	if ('$ref' in schema) {
		const { properties } = referredObject({ ref: schema.$ref, defs });
		return toObjectText({ fields: Object.entries(properties).map(([key, field]) => ({ key, text: toTypeText({ schema: field, defs, depth: depth + 1 }), description: field.description })), depth });
	}
	switch (schema.type) {
		case 'string':
			return schema.enum === undefined ? 'string' : toUnionText(schema.enum);
		case 'integer':
		case 'number':
			return 'number';
		case 'boolean':
			return 'boolean';
		case 'array':
			return toListText({ items: schema.items, defs, depth });
	}
};

/** The items of a list of app strings as a tuple at `depth`, one on each line when any of them is a list or an object. */
const toTupleText = ({ items, depth }: { readonly items: ReadonlyArray<AppText>; readonly depth: number }): string => {
	const texts = items.map((item) => toAppStringsText({ value: item, depth: depth + 1 }));
	if (items.every((item) => typeof item === 'string')) {
		return `readonly [${texts.join(', ')}]`;
	}
	return `readonly [\n${texts.map((text) => `${indentOf(depth + 1)}${text},`).join('\n')}\n${indentOf(depth)}]`;
};

/**
 * The TypeScript type of a value of the app strings, written to stand at
 * `depth`: a text is a `string`, a list a tuple as long, an object one with
 * the same keys. App strings have no declaration of their own, so their
 * type is the shape of the default locale directory's file.
 */
export const toAppStringsText = ({ value, depth }: { readonly value: AppText; readonly depth: number }): string => {
	if (typeof value === 'string') {
		return 'string';
	}
	if (Array.isArray(value)) {
		return toTupleText({ items: value as ReadonlyArray<AppText>, depth });
	}
	return toObjectText({ fields: Object.entries(value).map(([key, text]) => ({ key, text: toAppStringsText({ value: text, depth: depth + 1 }) })), depth });
};
