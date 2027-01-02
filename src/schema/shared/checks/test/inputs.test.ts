import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { refusalOf } from '../../test/making.ts';
import { AGENT_INIT_INPUT, checkInput } from '../inputs.ts';
import { INT, LIST_OF_INT, type RequiredFields } from '../required_fields.ts';

const file = 'schema/some.json';
const check = (properties: RequiredFields) =>
	checkInput({ file, requiredFields: { actors: LIST_OF_INT, actorIndex: INT }, definition: { input: { properties } } as unknown as TomatonDefinition });

it('takes the required fields, in any order', () => {
	expect(Effect.runSync(check({ actorIndex: INT, actors: LIST_OF_INT }))).toBeUndefined();
});

it('tells one of another type, one that is left out and one too many, each in the input', () => {
	expect(refusalOf(check({ actors: INT, more: INT }))).toEqual({
		file,
		mistakes: [
			{ path: 'input.properties.actors', message: 'must be { "type": "array", "items": { "type": "integer" } }' },
			{ path: 'input.properties.actorIndex', message: 'is missing' },
			{ path: 'input.properties.more', message: 'is not taken here' },
		],
	});
});

it("holds the input of an agent's init.json to the actors, its own and its config", () => {
	expect(AGENT_INIT_INPUT).toEqual({ actors: LIST_OF_INT, actorIndex: INT, config: { $ref: '#/$defs/Config' } });
});
