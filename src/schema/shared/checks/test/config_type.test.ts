import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { allAtOnce, pickUp } from '../../../../test/test_app.ts';
import { refusalOf } from '../../test/making.ts';
import { checkConfigType } from '../config_type.ts';

const file = 'schema/init.json';
/** Checks an init.json whose `Config` has `properties`. */
const check = (properties: Readonly<Record<string, object>>) =>
	checkConfigType({ file, definition: { $defs: { Config: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false } } } as unknown as TomatonDefinition });
const RANGE = { type: 'integer', minimum: 1, maximum: 5 };
const fieldsUpTo = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`field${index}`, RANGE]));
const valuesUpTo = (count: number) => Array.from({ length: count }, (_, index) => `value-${index}`);
const WHAT_A_FIELD_IS = 'must be a boolean, an integer with a "minimum" and a "maximum", or a string with an "enum" and no "maxLength": those are what a form can show';

it('takes a field of each of the three kinds, and none', () => {
	expect(Effect.runSync(checkConfigType({ file, definition: allAtOnce().init }))).toBeUndefined();
	expect(Effect.runSync(checkConfigType({ file, definition: pickUp().init }))).toBeUndefined();
});

it('takes as many fields and values as there may be, with their descriptions', () => {
	expect(Effect.runSync(check(fieldsUpTo(10)))).toBeUndefined();
	expect(Effect.runSync(check({ pile: { type: 'string', enum: valuesUpTo(20), description: 'How many stones' } }))).toBeUndefined();
});

it('tells every field of another kind, at its place', () => {
	expect(refusalOf(check({ count: { type: 'integer', minimum: 1 }, pile: { type: 'string' }, isOpen: { type: 'boolean' } }))).toEqual({
		file,
		mistakes: [{ path: '$defs.Config.properties.count', message: WHAT_A_FIELD_IS }, { path: '$defs.Config.properties.pile', message: WHAT_A_FIELD_IS }],
	});
});

it('refuses one field and one value too many', () => {
	expect(refusalOf(check(fieldsUpTo(11))).mistakes).toEqual([{ path: '$defs.Config', message: 'has 11 fields, and may have at most 10' }]);
	expect(refusalOf(check({ pile: { type: 'string', enum: valuesUpTo(21) } })).mistakes).toEqual([{ path: '$defs.Config.properties.pile.enum', message: 'has 21 values, and may have at most 20' }]);
});

it.each(['Small', '', 'very large', 'own_index', '小'])('refuses the value %j, which is no word of a-z, 0-9 and -', (value) => {
	expect(refusalOf(check({ pile: { type: 'string', enum: ['small', value] } })).mistakes).toEqual([{ path: '$defs.Config.properties.pile.enum[1]', message: 'must be a word of a-z, 0-9 and -' }]);
});

it('takes a value of 100 characters, and refuses a longer one', () => {
	const checkValue = (value: string) => check({ pile: { type: 'string', enum: ['small', value] } });
	expect(Effect.runSync(checkValue('a'.repeat(100)))).toBeUndefined();
	expect(refusalOf(checkValue('a'.repeat(101))).mistakes).toEqual([{ path: '$defs.Config.properties.pile.enum[1]', message: 'has 101 characters, and may have at most 100' }]);
});

it('takes a field with a name of 100 characters, and refuses a longer one', () => {
	const checkName = (name: string) => check({ [name]: RANGE });
	expect(Effect.runSync(checkName('a'.repeat(100)))).toBeUndefined();
	const tooLong = 'a'.repeat(101);
	expect(refusalOf(checkName(tooLong)).mistakes).toEqual([{ path: `$defs.Config.properties.${tooLong}`, message: 'has a name of 101 characters, and it may have at most 100' }]);
});

it('takes a whole number of the widest range a tomaton has', () => {
	expect(Effect.runSync(check({ count: { type: 'integer', minimum: Number.MIN_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER } }))).toBeUndefined();
});

it('refuses a file without a `Config`', () => {
	expect(refusalOf(checkConfigType({ file, definition: { $defs: {} } as unknown as TomatonDefinition })).mistakes).toEqual([{ path: '$defs.Config', message: 'is missing' }]);
});
