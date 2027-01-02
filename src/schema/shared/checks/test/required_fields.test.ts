import type { CelValueSchema } from '@tomatonapp/tomaton';
import { expect, it } from 'vitest';
import { INFO, LIST_OF_LIST_OF_VIEW } from '../../../sync/checks/required_fields.ts';
import { ACTION, BOOL, CONFIG, findDifferences, INT, LIST_OF_INT, LIST_OF_VIEW } from '../required_fields.ts';

const REQUIRED_TYPES: ReadonlyArray<readonly [CelValueSchema, string]> = [
	[BOOL, '{ "type": "boolean" }'],
	[INT, '{ "type": "integer" }'],
	[LIST_OF_INT, '{ "type": "array", "items": { "type": "integer" } }'],
	[ACTION, '{ "$ref": "#/$defs/Action" }'],
	[CONFIG, '{ "$ref": "#/$defs/Config" }'],
	[INFO, '{ "$ref": "#/$defs/Info" }'],
	[LIST_OF_VIEW, '{ "type": "array", "items": { "$ref": "#/$defs/View" } }'],
	[LIST_OF_LIST_OF_VIEW, '{ "type": "array", "items": { "type": "array", "items": { "$ref": "#/$defs/View" } } }'],
];

it.each(REQUIRED_TYPES)('takes %j and no other, and says it as its author writes it', (type, inWords) => {
	expect(JSON.parse(inWords)).toEqual(type);
	const others: ReadonlyArray<CelValueSchema> = [{ type: 'number' }, { $ref: '#/$defs/Take' }, ...REQUIRED_TYPES.map(([other]) => other).filter((other) => other !== type)];
	const mistakesWith = (given: CelValueSchema) => findDifferences({ requiredFields: { value: type }, declaredFields: { value: given }, pathOfName: (name) => name });
	expect(mistakesWith(structuredClone(type))).toEqual([]);
	expect(others.map(mistakesWith)).toEqual(others.map(() => [{ path: 'value', message: `must be ${inWords}` }]));
});

it('takes a type with descriptions, its own and that of its items', () => {
	const declaredFields: Readonly<Record<string, CelValueSchema>> = {
		actorIndex: { type: 'integer', description: 'Who acts' },
		actors: { type: 'array', items: { type: 'integer', description: 'An index' }, description: 'Everyone' },
		action: { $ref: '#/$defs/Action', description: 'What they send' },
	};
	expect(findDifferences({ requiredFields: { actorIndex: INT, actors: LIST_OF_INT, action: ACTION }, declaredFields, pathOfName: (name) => name })).toEqual([]);
});

it('says a type that is another without descriptions', () => {
	expect(findDifferences({ requiredFields: { actorIndex: INT }, declaredFields: { actorIndex: { type: 'string', description: 'Who acts' } }, pathOfName: (name) => name })).toEqual([
		{ path: 'actorIndex', message: 'must be { "type": "integer" }' },
	]);
});

it('tells a type that is left out, one that is another and one too many', () => {
	expect(findDifferences({
		requiredFields: { isOver: BOOL, result: LIST_OF_INT, info: INFO },
		declaredFields: { result: INT, info: INFO, more: INFO },
		pathOfName: (name) => `at.${name}`,
		pathOfType: (name) => `at.${name}.returns`,
	})).toEqual([
		{ path: 'at.isOver', message: 'is missing' },
		{ path: 'at.result.returns', message: 'must be { "type": "array", "items": { "type": "integer" } }' },
		{ path: 'at.more', message: 'is not taken here' },
	]);
});
