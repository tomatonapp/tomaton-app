import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { exampleDefinitions, exampleFiles, type Files, refusalOf } from '../../test/making.ts';
import { ACTOR_ACTION, checkActorAction, checkHasActorAction } from '../actor_action.ts';

const file = 'schema/main.json';
const IN_WORDS = '{ "type": "object", "properties": { "actorIndex": { "type": "integer" }, "action": { "$ref": "#/$defs/Action" } }, "required": [ "actorIndex", "action" ], "additionalProperties": false }';
const refusal = (message: string) => ({ file, mistakes: [{ path: '$defs.ActorAction', message }] });

describe('checkHasActorAction', () => {
	it('takes a main.json that has one, however it is declared, and gives nothing', () => {
		expect(Effect.runSync(checkHasActorAction(exampleFiles().main))).toBeUndefined();
		expect(Effect.runSync(checkHasActorAction({ $defs: { ActorAction: 5 } }))).toBeUndefined();
	});

	it('refuses a main.json without one, and says what it is', () => {
		const { main } = exampleFiles(({ main: { $defs } }) => {
			delete $defs.ActorAction;
		});
		expect(refusalOf(checkHasActorAction(main))).toEqual(refusal(`is missing: it is ${IN_WORDS}`));
	});

	it.each([null, 5, [], {}, { $defs: 5 }])('passes over %j, which has no objects', (given) => {
		expect(Effect.runSync(checkHasActorAction(given))).toBeUndefined();
	});
});

describe('checkActorAction', () => {
	const checkAfter = (change?: (files: Files) => void) => checkActorAction(exampleDefinitions(change).main);
	/** Checks a definition whose `ActorAction` is `declared`, which the rules of the example would not take. */
	const checkDeclared = (declared: object) => checkActorAction({ $defs: { ActorAction: declared } } as unknown as TomatonDefinition);

	it('takes that of the example, and one with descriptions', () => {
		expect(Effect.runSync(checkAfter())).toBeUndefined();
		expect(Effect.runSync(checkAfter(({ main: { $defs: { ActorAction } } }) => {
			ActorAction.description = 'A step with who takes it';
			ActorAction.properties.actorIndex.description = 'Who takes it';
			ActorAction.properties.action.description = 'The step';
		}))).toBeUndefined();
	});

	it.each<readonly [string, object]>([
		['a field too many', { ...ACTOR_ACTION, properties: { ...ACTOR_ACTION.properties, more: { type: 'integer' } }, required: ['actorIndex', 'action', 'more'] }],
		['a field left out', { ...ACTOR_ACTION, properties: { action: { $ref: '#/$defs/Action' } }, required: ['action'] }],
		['a field of another type', { ...ACTOR_ACTION, properties: { ...ACTOR_ACTION.properties, actorIndex: { type: 'number' } } }],
		['its fields in another order', { ...ACTOR_ACTION, required: ['action', 'actorIndex'] }],
	])('refuses one with %s', (_, declared) => {
		expect(refusalOf(checkDeclared(declared))).toEqual(refusal(`must be ${IN_WORDS}`));
	});
});
