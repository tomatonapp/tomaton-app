import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { checkInput } from '../../../shared/checks/inputs.ts';
import type { RequiredFields } from '../../../shared/checks/required_fields.ts';
import { AGENT_INPUT, INIT_INPUT, MAIN_INPUT } from '../inputs.ts';
import { addField, as, exampleDefinitions, type Files, refusalOf } from '../../test/making.ts';

const file = 'schema/some.json';
const refusalWith = ({ requiredFields, definition }: { readonly requiredFields: RequiredFields; readonly definition: TomatonDefinition }) => refusalOf(checkInput({ file, requiredFields, definition }));

/** Rules that read nothing of the input, so that the tomaton takes any. */
const WITHOUT_RULES = { start: { assigns: [], next: as('to.final', 'to') } };
/** `main.json` after `change`, with no expression that reads the input. */
const mainWith = (change: (files: Files) => void): TomatonDefinition => exampleDefinitions((files) => {
	files.main.states = WITHOUT_RULES;
	files.main.extractors = {};
	change(files);
}).main;

it('takes the fields in any order', () => {
	const definition = mainWith(({ main: { input } }) => {
		input.properties = Object.fromEntries(Object.entries(input.properties).reverse());
		input.required.reverse();
	});
	expect(Effect.runSync(checkInput({ file, requiredFields: MAIN_INPUT, definition }))).toBeUndefined();
});

it('holds the input of init.json to `actors` and `config`', () => {
	const { init } = exampleDefinitions(({ init: { input } }) => addField({ object: input, name: 'actorIndex', type: { type: 'integer' } }));
	expect(refusalWith({ requiredFields: INIT_INPUT, definition: init })).toEqual({ file, mistakes: [{ path: 'input.properties.actorIndex', message: 'is not taken here' }] });
});

it('refuses a field that is left out, and one too many', () => {
	const definition = mainWith(({ main }) => {
		main.input = { type: 'object', properties: { count: { type: 'integer' } }, required: ['count'], additionalProperties: false };
	});
	expect(refusalWith({ requiredFields: MAIN_INPUT, definition }).mistakes).toEqual([
		{ path: 'input.properties.actors', message: 'is missing' },
		{ path: 'input.properties.actorIndex', message: 'is missing' },
		{ path: 'input.properties.action', message: 'is missing' },
		{ path: 'input.properties.count', message: 'is not taken here' },
	]);
});

it('refuses a field of another type', () => {
	const definition = mainWith(({ main }) => {
		main.$defs.Take = main.$defs.Action;
		Object.assign(main.input.properties, { actors: { type: 'integer' }, actorIndex: { type: 'string' }, action: { $ref: '#/$defs/Take' } });
	});
	expect(refusalWith({ requiredFields: MAIN_INPUT, definition }).mistakes).toEqual([
		{ path: 'input.properties.actors', message: 'must be { "type": "array", "items": { "type": "integer" } }' },
		{ path: 'input.properties.actorIndex', message: 'must be { "type": "integer" }' },
		{ path: 'input.properties.action', message: 'must be { "$ref": "#/$defs/Action" }' },
	]);
});

it('holds the input of an agent to an info, and no action', () => {
	const { agent } = exampleDefinitions((files) => {
		files.agent.states = WITHOUT_RULES;
		files.agent.input.properties.info = { type: 'integer' };
		addField({ object: files.agent.input, name: 'action', type: { $ref: '#/$defs/Action' } });
	});
	expect(refusalWith({ requiredFields: AGENT_INPUT, definition: agent }).mistakes).toEqual([
		{ path: 'input.properties.info', message: 'must be { "$ref": "#/$defs/Info" }' },
		{ path: 'input.properties.action', message: 'is not taken here' },
	]);
});
