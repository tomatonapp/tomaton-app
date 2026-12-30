import { extractEffect, makeTomatonEffect } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { checkInitialContext } from '../initial_context.ts';
import { exampleDefinitions, exampleFiles, refusalOf } from '../../../sync/test/making.ts';

const file = 'schema/initial-context.json';
const { main, agent } = exampleDefinitions();
const { initialContext, agentInitialContext } = exampleFiles();

it('takes one that fits, of an app and of an agent', () => {
	expect(Effect.runSync(checkInitialContext({ file, definition: main, given: initialContext }))).toBeUndefined();
	expect(Effect.runSync(checkInitialContext({ file, definition: agent, given: agentInitialContext }))).toBeUndefined();
});

it('tells everything in it that does not fit, each at its place', () => {
	const { scores: _, ...others } = initialContext;
	expect(refusalOf(checkInitialContext({ file, definition: main, given: { ...others, stones: 1.5, views: [{ stones: 1 }], more: 1 } }))).toEqual({
		file,
		mistakes: [
			{ path: 'more', message: 'Expected no excess property' },
			{ path: 'stones', message: 'Expected an integer' },
			{ path: 'scores', message: 'Missing key' },
			{ path: 'views.0.current', message: 'Missing key' },
		],
	});
});

describe('what it takes, as a tomaton does when it runs', () => {
	const type = (name: 'integer' | 'number' | 'string' | 'boolean') => ({ type: name }) as const;
	const objectOf = (properties: Readonly<Record<string, object>>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false }) as const;
	const definition = {
		$defs: { Card: objectOf({ rank: type('integer') }), Hand: objectOf({ cards: { type: 'array', items: { $ref: '#/$defs/Card' } } }), Nothing: objectOf({}) },
		context: objectOf({ count: type('integer'), share: type('number'), name: type('string'), isOver: type('boolean'), hand: { $ref: '#/$defs/Hand' }, nothing: { $ref: '#/$defs/Nothing' } }),
		input: objectOf({}),
		functions: {},
		states: { start: { assigns: [], next: { expression: 'to.final', scope: ['to'] } } },
		extractors: {},
	} as unknown as typeof main;
	const fitting = { count: 0, share: 0.5, name: '', isOver: false, hand: { cards: [{ rank: 1 }] }, nothing: {} };
	const tomaton = Effect.runSync(makeTomatonEffect({ definition, functions: {} }));
	const passes = (effect: Effect.Effect<unknown, unknown>): boolean => Effect.runSync(Effect.match(effect, { onSuccess: () => true, onFailure: () => false }));

	it.each<[unknown, boolean]>([
		[fitting, true],
		[{ ...fitting, count: 2 ** 53 - 1 }, true],
		[{ ...fitting, count: 2 ** 53 }, false],
		[{ ...fitting, count: -(2 ** 53) }, false],
		[{ ...fitting, count: 1.5 }, false],
		[{ ...fitting, count: '1' }, false],
		[{ ...fitting, count: null }, false],
		[{ ...fitting, share: 1e300 }, true],
		[{ ...fitting, name: 1 }, false],
		[{ ...fitting, isOver: 0 }, false],
		[{ ...fitting, hand: { cards: [] } }, true],
		[{ ...fitting, hand: { cards: {} } }, false],
		[{ ...fitting, hand: { cards: [{ rank: 1, suit: 1 }] } }, false],
		[{ ...fitting, hand: { cards: [{}] } }, false],
		[{ ...fitting, nothing: 5 }, false],
		[{ ...fitting, nothing: { more: 1 } }, false],
		[{ ...fitting, more: 1 }, false],
		[{}, false],
		[null, false],
		[5, false],
		[[], false],
	])('%j: %s', (given, fits) => {
		expect(passes(checkInitialContext({ file, definition, given }))).toBe(fits);
		expect(passes(extractEffect({ tomaton, context: given as never, input: {}, extractors: [] }))).toBe(fits);
	});
});
