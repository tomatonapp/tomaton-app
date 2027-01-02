import { extractEffect, proceedEffect } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { seedRandom } from '../functions/random.ts';
import { makeSyncTomaton } from '../make_sync_tomaton.ts';
import { exampleFiles } from '../../sync/test/making.ts';

const SEED = seedRandom([1, 2, 3, 4]);
const actors = [0, 1];
const { main, init, initialContext, defaultConfig, agent, agentInitialContext } = exampleFiles();

it('makes the tomaton of main.json, of init.json and of an agent, each from the JSON as its author writes it', () => Effect.runPromise(Effect.gen(function* () {
	const source = { state: SEED };
	const prepared = yield* proceedEffect({ tomaton: yield* makeSyncTomaton({ given: init, source }), context: initialContext, input: { actors, config: defaultConfig } });

	const tomaton = yield* makeSyncTomaton({ given: main, source });
	const { info } = yield* extractEffect({ tomaton, context: prepared, input: { actors, actorIndex: 0, action: { count: 0 } }, extractors: ['info'] });
	expect(info).toEqual({ stones: prepared.stones, current: 0 });

	const acting = yield* makeSyncTomaton({ given: agent, source });
	const input = { actors, actorIndex: 0, info: { stones: 7, current: 0 } };
	const context = yield* proceedEffect({ tomaton: acting, context: agentInitialContext, input });
	const { action } = yield* extractEffect({ tomaton: acting, context, input, extractors: ['action'] });
	expect(action).toEqual({ count: 3 });
	expect(yield* proceedEffect({ tomaton, context: prepared, input: { actors, actorIndex: 0, action: { count: 3 } } })).toMatchObject({ stones: Number(prepared.stones) - 3 });
})));

it('draws from the state of the source it was given, and leaves the next there', () => Effect.runPromise(Effect.gen(function* () {
	const source = { state: SEED };
	const tomaton = yield* makeSyncTomaton({ given: init, source });
	const prepare = proceedEffect({ tomaton, context: initialContext, input: { actors, config: defaultConfig } });
	const prepared = yield* prepare;
	expect(source.state).not.toEqual(SEED);
	source.state = SEED;
	expect(yield* prepare).toEqual(prepared);
})));

it('fails with what the tomaton says of JSON it cannot be made of', () => {
	const { init: listing } = exampleFiles(({ init: changed }) => {
		changed.states.start.next = { expression: 'to.final', scope: ['to', 'missing'] };
	});
	expect(Effect.runSync(Effect.flip(makeSyncTomaton({ given: listing, source: { state: SEED } })))).toMatchObject({ _tag: 'InvalidTomaton' });
});
