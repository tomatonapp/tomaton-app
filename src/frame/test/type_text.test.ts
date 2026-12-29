/** The types of a tomaton's `$defs`, and an app's strings, written as TypeScript types. */
import type { CelValueSchema } from '@tomatonapp/tomaton';
import { describe, expect, it } from 'vitest';
import { BOOL, INT, listOf, objectOf, refTo, STRING } from '../../test/schema_json.ts';
import { type NamedObjects, toAppStringsText, toObjectText, toPropertyKey, toTypeText } from '../type_text.ts';

const textOf = (schema: CelValueSchema, defs: Readonly<Record<string, object>> = {}): string => toTypeText({ schema, defs: defs as NamedObjects, depth: 0 });

describe('toTypeText', () => {
	it('writes each form as its TypeScript type', () => {
		expect(textOf(STRING)).toBe('string');
		expect(textOf(INT)).toBe('number');
		expect(textOf({ type: 'number' })).toBe('number');
		expect(textOf(BOOL)).toBe('boolean');
		expect(textOf({ type: 'array', items: { type: 'array', items: BOOL } })).toBe('ReadonlyArray<ReadonlyArray<boolean>>');
	});

	it('writes an object where it is referred to, with every field readonly and none optional, and one inside another a level deeper', () => {
		const defs = { Stage: objectOf({ scene: INT, names: listOf(STRING), at: refTo('Point') }), Point: objectOf({ x: INT }), Nothing: objectOf({}) };
		expect(textOf(refTo('Stage'), defs)).toBe('{\n\treadonly scene: number;\n\treadonly names: ReadonlyArray<string>;\n\treadonly at: {\n\t\treadonly x: number;\n\t};\n}');
		expect(textOf({ type: 'array', items: refTo('Point') }, defs)).toBe('ReadonlyArray<{\n\treadonly x: number;\n}>');
		expect(textOf(refTo('Nothing'), defs)).toBe('Readonly<Record<string, never>>');
	});

	it('writes a text with an `enum` as the union of its texts, each as JSON writes it, and in brackets in a list', () => {
		const words = { type: 'string', enum: ['LIFT', 'SANDBAG'], maxLength: 7 } as const;
		expect(textOf(words)).toBe('"LIFT" | "SANDBAG"');
		expect(textOf({ type: 'array', items: words })).toBe('ReadonlyArray<("LIFT" | "SANDBAG")>');
		expect(textOf({ type: 'array', items: { type: 'array', items: words } })).toBe('ReadonlyArray<ReadonlyArray<("LIFT" | "SANDBAG")>>');
		expect(textOf({ type: 'string', enum: ['say "yes"', 'a\\b', 'two\nlines', ''] })).toBe(String.raw`"say \"yes\"" | "a\\b" | "two\nlines" | ""`);
	});

	it("writes a field's description above it, at its depth, and not those of what it refers to or holds", () => {
		const defs = {
			Stage: objectOf({ scene: { ...INT, description: 'From 1' }, at: { ...refTo('Point'), description: 'Where' }, names: listOf({ ...STRING, description: 'A name' }) }),
			Point: { ...objectOf({ x: { ...INT, description: 'Across' } }), description: 'A point' },
		};
		expect(textOf(refTo('Stage'), defs)).toBe('{\n\t/** From 1 */\n\treadonly scene: number;\n\t/** Where */\n\treadonly at: {\n\t\t/** Across */\n\t\treadonly x: number;\n\t};\n\treadonly names: ReadonlyArray<string>;\n}');
	});

	it('throws for a reference to a type that is not there, which the tomaton refuses before', () => {
		expect(() => textOf(refTo('Missing'))).toThrow('#/$defs/Missing refers to no type');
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

describe('toObjectText', () => {
	it.each([
		{ of: 'several lines', description: ' One\n\ttwo\r\nthree\u2028four ', comment: '/** One two three four */' },
		{ of: 'an end of a comment', description: 'All of a*/b/* and **//', comment: '/** All of a* /b/* and ** // */' },
		{ of: 'a star before a line break and a slash', description: 'a*\n/b', comment: '/** a* /b */' },
	])('writes a description of $of as one comment on one line', ({ description, comment }) => {
		expect(toObjectText({ fields: [{ key: 'name', text: 'string', description }], depth: 0 })).toBe(`{\n\t${comment}\n\treadonly name: string;\n}`);
	});

	it.each([undefined, '', ' \n '])('writes no comment for the description %j', (description) => {
		expect(toObjectText({ fields: [{ key: 'name', text: 'string', description }], depth: 0 })).toBe('{\n\treadonly name: string;\n}');
	});

	it('writes the fields given, one level deeper than the object', () => {
		expect(toObjectText({ fields: [{ key: 'name', text: 'string' }], depth: 1 })).toBe("{\n\t\treadonly name: string;\n\t}");
	});
});
