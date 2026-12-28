/**
 * A tomaton's type declarations, and its app strings, written as TypeScript
 * types: what `frontend_types.ts` puts together into the file an app's
 * frontend is written against.
 */
import type { ValidTomaton } from '@tomatonapp/tomaton-v1';
import type { AppText } from '../app/metadata/locale_directory/app_strings.ts';

/** A type declaration of a tomaton, as the tomaton format reads one. */
export type TypeDeclaration = ValidTomaton['definition']['mainFunction']['viewSchema'];

/** The `$defs` of a tomaton: its named type declarations. */
export type NamedDeclarations = Readonly<Record<string, TypeDeclaration>>;

/** One tab for each level of `depth`. */
const indentOf = (depth: number): string => '\t'.repeat(depth);

/** A key as a TypeScript type writes it: as it is when it is a name, and quoted otherwise. */
export const toPropertyKey = (key: string): string => (/^[A-Za-z_$][A-Za-z0-9_$]*$/u.test(key) ? key : JSON.stringify(key));

/** A description as a comment over a field, at `depth`, on one line; nothing when there is none. The end of a comment inside it would end this one, so it is broken up. */
const commentOf = ({ description, depth }: { readonly description: string | undefined; readonly depth: number }): string =>
	description === undefined || description.trim() === '' ? '' : `${indentOf(depth)}/** ${description.trim().replaceAll('*/', '* /').replaceAll('\n', ' ')} */\n`;

/** A text as a TypeScript string literal, in single quotes. */
export const toStringLiteral = (text: string): string => `'${JSON.stringify(text).slice(1, -1).replaceAll('\\"', '"').replaceAll("'", "\\'")}'`;

/** One field of an object type: its key, its type as text, and what it is. */
export interface FieldText {
	readonly key: string;
	readonly text: string;
	readonly description?: string;
}

/** The fields of an object type, each on its own line one level deeper than `depth`, between braces; a record of nothing for none. */
export const toObjectText = ({ fields, depth }: { readonly fields: ReadonlyArray<FieldText>; readonly depth: number }): string => {
	if (fields.length === 0) {
		return 'Readonly<Record<string, never>>';
	}
	const lines = fields.map(({ key, text, description }) => `${commentOf({ description, depth: depth + 1 })}${indentOf(depth + 1)}readonly ${toPropertyKey(key)}: ${text};`);
	return `{\n${lines.join('\n')}\n${indentOf(depth)}}`;
};

/** The declaration `ref` refers to (`#/$defs/<name>`) among `defs`. Throws for one that is not there, which the validator has refused before. */
const referredOf = ({ ref, defs }: { readonly ref: string; readonly defs: NamedDeclarations }): TypeDeclaration => {
	const declaration = defs[ref.slice('#/$defs/'.length)];
	if (declaration === undefined) {
		throw new Error(`${ref} refers to no type of the tomaton's $defs`);
	}
	return declaration;
};

/** A string's type: the union of its values when it has an `enum`, and `string` otherwise. */
const toStringText = (values: ReadonlyArray<string> | undefined): string => (values === undefined ? 'string' : values.map(toStringLiteral).join(' | '));

/**
 * The TypeScript type of `declaration`, written to stand at `depth` (the
 * indentation of the line it starts on). A reference is written out in
 * place, not named, so that the names of a tomaton's `$defs` cannot meet the
 * names of the file (a tomaton may name one `Actor`, as the file does); a
 * type cannot contain itself, so writing it out ends. No field of a struct
 * is optional, since every one is in `required`.
 */
export const toTypeText = ({ declaration, defs, depth }: { readonly declaration: TypeDeclaration; readonly defs: NamedDeclarations; readonly depth: number }): string => {
	if ('$ref' in declaration) {
		return toTypeText({ declaration: referredOf({ ref: declaration.$ref, defs }), defs, depth });
	}
	switch (declaration.type) {
		case 'string':
			return toStringText(declaration.enum);
		case 'integer':
		case 'number':
			return 'number';
		case 'boolean':
			return 'boolean';
		case 'array':
			return `ReadonlyArray<${toTypeText({ declaration: declaration.items, defs, depth })}>`;
		case 'object':
			return toObjectText({
				fields: Object.entries(declaration.properties).map(([key, field]) => ({ key, text: toTypeText({ declaration: field, defs, depth: depth + 1 }), description: field.description })),
				depth,
			});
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
