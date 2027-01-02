import { expect, it } from 'vitest';
import type { ConfigField } from '../../../schema/shared/config/config_fields.ts';
import { type ConfigNames, findConfigNameMistakes } from '../config_names.ts';

const fields: ReadonlyArray<ConfigField> = [
	{ name: 'pile', kind: 'string', values: ['small', 'constructor'] },
	{ name: 'count', kind: 'integer', minimum: 1, maximum: 5 },
];
const PILE = { name: 'The pile', values: { small: 'Small', constructor: 'Built' } };
const COUNT = { name: 'How many' };
const mistakesOf = (names: ConfigNames) => findConfigNameMistakes({ path: 'config', names, fields, initFile: 'schema/init.json' });

it('finds nothing wrong in a name for each field and each value', () => {
	expect(mistakesOf({ pile: PILE, count: COUNT })).toEqual([]);
});

it('tells each field without a name, and each name of no field', () => {
	expect(mistakesOf({ pile: PILE, more: COUNT })).toEqual([
		{ path: 'config.count', message: 'is missing: each field of the Config of schema/init.json has its name here' },
		{ path: 'config.more', message: 'is the name of no field of the Config of schema/init.json' },
	]);
});

it('tells each value without a name, and each name of no value', () => {
	expect(mistakesOf({ pile: { name: 'The pile', values: { small: 'Small', large: 'Large' } }, count: COUNT }).map(({ path }) => path)).toEqual(['config.pile.values.constructor', 'config.pile.values.large']);
});

it('has `values` for a choice, and for no other field', () => {
	expect(mistakesOf({ pile: { name: 'The pile' }, count: { ...COUNT, values: {} } })).toEqual([
		{ path: 'config.pile.values', message: 'is missing: the field is a choice, and each of its values has its name here' },
		{ path: 'config.count.values', message: 'is not taken here: the field is no choice, and has no values to name' },
	]);
});
