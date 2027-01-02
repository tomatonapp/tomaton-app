import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { checkInput } from '../../../shared/checks/inputs.ts';
import { addField, as, exampleDefinitions, type Files, refusalOf } from '../../test/making.ts';
import { AGENT_INPUT, INIT_INPUT, MAIN_INPUT } from '../inputs.ts';

const file = 'schema/some.json';
const REQUIRED_FIELDS = { init: INIT_INPUT, main: MAIN_INPUT, agent: AGENT_INPUT };
type Name = keyof typeof REQUIRED_FIELDS;

/** The check of the input of the example's file `name` after `change`, with no expression that reads the input, so that the tomaton takes any. */
const checkAfter = ({ name, change = () => {} }: { readonly name: Name; readonly change?: (input: any) => void }) => {
	const definitions = exampleDefinitions((files: Files) => {
		files[name].states = { start: { assigns: [], next: as('to.final', 'to') } };
		if (name === 'main') {
			files.main.extractors = {};
		}
		change(files[name].input);
	});
	return checkInput({ file, requiredFields: REQUIRED_FIELDS[name], definition: definitions[name] });
};

it.each<Name>(['init', 'main', 'agent'])('takes that of %s.json of the example', (name) => {
	expect(Effect.runSync(checkAfter({ name }))).toBeUndefined();
});

describe('each field', () => {
	it.each<readonly [Name, string, string]>([
		['init', 'actors', '{ "type": "array", "items": { "type": "integer" } }'],
		['init', 'sessionMilliseconds', '{ "type": "integer" }'],
		['init', 'config', '{ "$ref": "#/$defs/Config" }'],
		['main', 'actors', '{ "type": "array", "items": { "type": "integer" } }'],
		['main', 'actions', '{ "type": "array", "items": { "$ref": "#/$defs/ActorAction" } }'],
		['main', 'elapsedMilliseconds', '{ "type": "integer" }'],
		['main', 'sessionMilliseconds', '{ "type": "integer" }'],
		['agent', 'actors', '{ "type": "array", "items": { "type": "integer" } }'],
		['agent', 'actorIndex', '{ "type": "integer" }'],
		['agent', 'view', '{ "$ref": "#/$defs/View" }'],
	])('of %s.json, %s, is refused with another type', (name, field, inWords) => {
		const change = (input: any): void => {
			input.properties[field] = { type: 'number' };
		};
		expect(refusalOf(checkAfter({ name, change }))).toEqual({ file, mistakes: [{ path: `input.properties.${field}`, message: `must be ${inWords}` }] });
	});
});

it("refuses a sync app's one action and its actor in main.json", () => {
	const change = (input: any): void => {
		delete input.properties.actions;
		input.required = input.required.filter((field: string) => field !== 'actions');
		addField({ object: input, name: 'actorIndex', type: { type: 'integer' } });
		addField({ object: input, name: 'action', type: { $ref: '#/$defs/Action' } });
	};
	expect(refusalOf(checkAfter({ name: 'main', change })).mistakes).toEqual([
		{ path: 'input.properties.actions', message: 'is missing' },
		{ path: 'input.properties.actorIndex', message: 'is not taken here' },
		{ path: 'input.properties.action', message: 'is not taken here' },
	]);
});

it('gives an agent no time', () => {
	const change = (input: any): void => addField({ object: input, name: 'elapsedMilliseconds', type: { type: 'integer' } });
	expect(refusalOf(checkAfter({ name: 'agent', change })).mistakes).toEqual([{ path: 'input.properties.elapsedMilliseconds', message: 'is not taken here' }]);
});
