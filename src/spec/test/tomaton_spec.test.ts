import { Ajv2020 } from 'ajv/dist/2020.js';
import { expect, it } from 'vitest';
import { as, objectOf } from '../../test/schema_json.ts';
import { makeSpecWithExtractors, makeSpecWithoutExtractors } from '../tomaton_spec.ts';

const integer = { type: 'integer' } as const;
const Pile = { type: 'object', properties: { count: integer }, required: ['count'], additionalProperties: false } as const;
const title = 'A file';
const inWords = ['What it is.', 'What holds for it.'];
const requiredInput = { count: integer };

/** The JSON of a file with an input of `count`. */
const fileWith = (parts: object) => ({ $defs: { Config: objectOf({}) }, context: objectOf({}), input: objectOf({ count: integer }), states: { start: { assigns: [], next: as('to.final', 'to') } }, ...parts });
const extractorOf = (returns: object) => ({ ...as('1'), returns });

it('says the title and the words first, and then what holds for every tomaton', () => {
	const spec = makeSpecWithoutExtractors({ title, inWords, requiredInput });
	expect(spec.title).toBe(title);
	expect(spec.description).toMatch(/^What it is\.\nWhat holds for it\.\n\nWhat holds for every tomaton:\n/u);
});

it('takes no extractors in a file out of which nobody reads anything', () => {
	const takes = new Ajv2020().compile(makeSpecWithoutExtractors({ title, inWords, requiredInput }));
	expect([takes(fileWith({})), takes(fileWith({ extractors: {} }))]).toEqual([true, false]);
});

it('takes in the `Config` of a file without extractors only what a form can show', () => {
	const takes = new Ajv2020().compile(makeSpecWithoutExtractors({ title, inWords, requiredInput }));
	const takesConfig = (fields: Readonly<Record<string, unknown>>) => takes(fileWith({ $defs: { Config: objectOf(fields) } }));
	const choice = { type: 'string', enum: ['small', 'own-index', '3', 'a'.repeat(100)] };
	const range = { type: 'integer', minimum: 1, maximum: 5 };
	expect(takesConfig({ isOpen: { type: 'boolean', description: 'Whether all see' }, count: range, pile: choice })).toBe(true);
	const refused = [integer, { type: 'string' }, { ...choice, maxLength: 5 }, { type: 'string', enum: ['Small'] }, { type: 'string', enum: ['a'.repeat(101)] }, { type: 'string', enum: Array.from({ length: 21 }, (_, index) => `${index}`) }, { type: 'number', minimum: 0, maximum: 1 }, { type: 'array', items: integer }];
	expect(refused.map((field) => takesConfig({ field }))).toEqual(refused.map(() => false));
	expect([takesConfig({ ['a'.repeat(100)]: range }), takesConfig({ ['a'.repeat(101)]: range })]).toEqual([true, false]);
	const fieldsUpTo = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`field${index}`, range]));
	expect([takesConfig(fieldsUpTo(10)), takesConfig(fieldsUpTo(11)), takes(fileWith({ $defs: {} }))]).toEqual([true, false, false]);
});

it('takes exactly the required extractors, and the required objects as they are', () => {
	const spec = makeSpecWithExtractors({ title, inWords, requiredInput, requiredExtractors: { score: integer }, requiredObjects: { Pile } });
	const takes = new Ajv2020().compile(spec);
	const score = extractorOf(integer);
	const takesWith = ({ $defs = { Pile }, extractors }: { readonly $defs?: object; readonly extractors: object }) => takes(fileWith({ $defs, extractors }));
	expect(takesWith({ extractors: { score } })).toBe(true);
	expect([takesWith({ extractors: {} }), takesWith({ extractors: { score, more: score } }), takesWith({ extractors: { score: extractorOf({ type: 'boolean' }) } })]).toEqual([false, false, false]);
	expect([takesWith({ $defs: {}, extractors: { score } }), takesWith({ $defs: { Pile: objectOf({ count: { type: 'number' } }) }, extractors: { score } })]).toEqual([false, false]);
});
