/** A tomaton's type declarations, and its app strings, written as TypeScript types. */
import { describe, expect, it } from 'vitest';
import { type NamedDeclarations, type TypeDeclaration, toAppStringsText, toObjectText, toPropertyKey, toStringLiteral, toTypeText } from '../type_text.ts';

const NO_DEFS: NamedDeclarations = {};

const textOf = (declaration: TypeDeclaration, defs: NamedDeclarations = NO_DEFS): string => toTypeText({ declaration, defs, depth: 0 });

describe('toTypeText', () => {
	it('writes each form as its TypeScript type', () => {
		expect(textOf({ type: 'string', maxLength: 10 })).toBe('string');
		expect(textOf({ type: 'string', enum: ['north', "it's"] })).toBe("'north' | 'it\\'s'");
		expect(textOf({ type: 'integer', minimum: 0 })).toBe('number');
		expect(textOf({ type: 'number' })).toBe('number');
		expect(textOf({ type: 'boolean' })).toBe('boolean');
		expect(textOf({ type: 'array', items: { type: 'array', items: { type: 'boolean' }, maxItems: 2 }, maxItems: 3 })).toBe('ReadonlyArray<ReadonlyArray<boolean>>');
	});

	it('writes a struct with every field readonly and none optional, a description as a comment over its field', () => {
		const declaration: TypeDeclaration = {
			type: 'object',
			additionalProperties: false,
			required: ['scene', 'names'],
			properties: { scene: { type: 'integer', description: 'How many scenes there were.' }, names: { type: 'array', maxItems: 4, items: { type: 'string', maxLength: 9 } } },
		};
		expect(textOf(declaration)).toBe('{\n\t/** How many scenes there were. */\n\treadonly scene: number;\n\treadonly names: ReadonlyArray<string>;\n}');
	});

	it('indents a struct inside another one level deeper', () => {
		const inner: TypeDeclaration = { type: 'object', additionalProperties: false, required: ['x'], properties: { x: { type: 'integer' } } };
		expect(textOf({ type: 'object', additionalProperties: false, required: ['at'], properties: { at: inner } })).toBe('{\n\treadonly at: {\n\t\treadonly x: number;\n\t};\n}');
	});

	it('writes a reference out where it is used', () => {
		const defs: NamedDeclarations = { Actor: { type: 'integer', minimum: 0, maximum: 7 }, Votes: { type: 'array', maxItems: 8, items: { $ref: '#/$defs/Actor' } } };
		expect(textOf({ $ref: '#/$defs/Votes' }, defs)).toBe('ReadonlyArray<number>');
	});

	it('throws for a reference to a type that is not there, which the validator refuses before', () => {
		expect(() => textOf({ $ref: '#/$defs/Missing' })).toThrow('#/$defs/Missing refers to no type');
	});

	it('breaks up the end of a comment inside a description', () => {
		const declaration: TypeDeclaration = { type: 'object', additionalProperties: false, required: ['x'], properties: { x: { type: 'integer', description: 'ends */ here' } } };
		expect(textOf(declaration)).toContain('/** ends * / here */');
	});
});

describe('toAppStringsText', () => {
	it('writes a text as a string, a list as a tuple as long, and an object with the same keys', () => {
		expect(toAppStringsText({ value: { caption: { vote: '{actor} votes' }, words: ['apple', 'pear'] }, depth: 0 })).toBe(
			'{\n\treadonly caption: {\n\t\treadonly vote: string;\n\t};\n\treadonly words: readonly [string, string];\n}',
		);
	});

	it('writes a list holding lists or objects one item on each line', () => {
		expect(toAppStringsText({ value: [['a'], { b: 'c' }], depth: 0 })).toBe('readonly [\n\treadonly [string],\n\t{\n\t\treadonly b: string;\n\t},\n]');
	});

	it('quotes a key that is not a name', () => {
		expect(toAppStringsText({ value: { 'two words': 'x' }, depth: 0 })).toBe('{\n\treadonly "two words": string;\n}');
	});

	it('writes no strings as a record of nothing', () => {
		expect(toAppStringsText({ value: {}, depth: 0 })).toBe('Readonly<Record<string, never>>');
	});
});

describe('toPropertyKey', () => {
	it('keeps a name, and quotes anything else', () => {
		expect(toPropertyKey('scene')).toBe('scene');
		expect(toPropertyKey('$x_1')).toBe('$x_1');
		expect(toPropertyKey('1st')).toBe('"1st"');
		expect(toPropertyKey('a-b')).toBe('"a-b"');
	});
});

describe('toStringLiteral', () => {
	it('writes a text in single quotes, escaping what must be', () => {
		expect(toStringLiteral('THROW')).toBe("'THROW'");
		expect(toStringLiteral('say "hi"')).toBe('\'say "hi"\'');
		expect(toStringLiteral("it's\n")).toBe("'it\\'s\\n'");
	});
});

describe('toObjectText', () => {
	it('writes the fields given, one level deeper than the object', () => {
		expect(toObjectText({ fields: [{ key: 'name', text: "'END'" }], depth: 1 })).toBe("{\n\t\treadonly name: 'END';\n\t}");
	});
});
