import { type CelObject, extract, implementationsOf, makeTomaton, proceed } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { makeSyncFunctions } from '../../shared/functions/functions.ts';
import { seedRandom } from '../../shared/functions/random.ts';
import { checkInit, checkMain, readMain } from '../sync_tomatons.ts';
import { addField, as, exampleDefinitions, exampleFiles, type Files, refusalOf } from './making.ts';

/** `checkInit` on the example's files after `change`. */
const checkInitAfter = (change?: (files: Files) => void) => checkInit({ given: exampleFiles(change).init, main: exampleDefinitions().main });

describe('checkMain', () => {
	it('takes that of the example, and gives nothing', () => {
		expect(Effect.runSync(checkMain(exampleDefinitions().main))).toBeUndefined();
	});

	it.each<readonly [string, (files: Files) => void]>([
		['input.properties.more', ({ main }) => addField({ object: main.input, name: 'more', type: { type: 'integer' } })],
		['extractors.more', ({ main }) => {
			main.extractors.more = main.extractors.isOver;
		}],
		['extractors.isOver', ({ main }) => {
			Object.assign(main.extractors.isOver, as('random(0, 1) == 0', 'random'));
		}],
	])('refuses a mistake at %s', (path, change) => {
		const { file, mistakes } = refusalOf(checkMain(exampleDefinitions(change).main));
		expect(mistakes.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/main.json: ${path}`]);
	});
});

describe('readMain', () => {
	it('gives the definition of the example', () => {
		expect(Effect.runSync(readMain(exampleFiles().main))).toEqual(exampleDefinitions().main);
	});

	it('refuses JSON that is no tomaton, and a tomaton that is no main.json', () => {
		expect(refusalOf(readMain({})).file).toBe('schema/main.json');
		const { main } = exampleFiles(({ main: changed }) => {
			changed.extractors.more = changed.extractors.isOver;
		});
		expect(refusalOf(readMain(main))).toMatchObject({ file: 'schema/main.json', mistakes: [{ path: 'extractors.more' }] });
	});
});

describe('checkInit', () => {
	it('takes that of the example, and gives nothing', () => {
		expect(Effect.runSync(checkInitAfter())).toBeUndefined();
	});

	it.each<readonly [string, (files: Files) => void]>([
		['initialContext', ({ init }) => {
			init.initialContext = {};
		}],
		['input.properties.more', ({ init }) => addField({ object: init.input, name: 'more', type: { type: 'integer' } })],
		['$defs.Config.properties.name', ({ init }) => addField({ object: init.$defs.Config, name: 'name', type: { type: 'string' } })],
		['context', ({ init }) => addField({ object: init.context, name: 'more', type: { type: 'integer' } })],
		['states.start.next', ({ init }) => {
			init.states.start.next = as('random(0, 1) == 0 ? to.final : to.final', 'random', 'to');
		}],
	])('refuses a mistake at %s', (path, change) => {
		const { file, mistakes } = refusalOf(checkInitAfter(change));
		expect(mistakes.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/init.json: ${path}`]);
	});
});

describe('the example, when it is run', () => {
	const { init, main } = exampleDefinitions();
	const functions = implementationsOf(makeSyncFunctions({ state: seedRandom([1, 2, 3, 4]) }));
	const tomaton = makeTomaton({ definition: main, functions });
	const actors = [0, 1];
	const extractors = ['activeActors', 'info', 'views', 'audienceViews', 'revealedViews', 'isOver', 'result'] as const;
	const read = (context: CelObject) => extract({ tomaton, context, input: { actors, actorIndex: -1, action: { count: 0 } }, extractors });
	const take = ({ context, actorIndex, count }: { readonly context: CelObject; readonly actorIndex: number; readonly count: number }) =>
		proceed({ tomaton, context, input: { actors, actorIndex, action: { count } } });
	/** What the three extractors give when everyone sees `view` alone, and nothing is left to reveal. */
	const shownToEveryone = (view: CelObject) => ({ views: actors.map(() => [view]), audienceViews: [view], revealedViews: [] });
	const prepared = proceed({ tomaton: makeTomaton({ definition: init, functions }), context: exampleFiles().initialContext, input: { actors, config: exampleFiles().defaultConfig } });

	it('goes from its start to its end', () => {
		const stones = prepared.stones as number;
		expect(stones).toBeGreaterThanOrEqual(10);
		expect(read(prepared)).toEqual({ activeActors: [0], info: { stones, current: 0 }, ...shownToEveryone({ stones, current: 0 }), isOver: false, result: [0, 0] });

		let context = prepared;
		for (let taken = 0; taken < stones; taken++) {
			context = take({ context, actorIndex: taken % 2, count: 1 });
		}
		const last = (stones - 1) % 2;
		expect(read(context)).toEqual({ activeActors: [], info: { stones: 0, current: 1 - last }, ...shownToEveryone({ stones: 0, current: 1 - last }), isOver: true, result: actors.map((actor) => (actor === last ? 1 : 0)) });
	});

	it.each([
		['0 stones', 10, 0],
		['4 stones', 10, 4],
		['more than there are', 2, 3],
	])('takes no stone for an action of %s, and the next actor is active', (_, stones, count) => {
		const context = take({ context: { ...prepared, stones }, actorIndex: 0, count });
		expect(read(context)).toEqual({ activeActors: [1], info: { stones, current: 1 }, ...shownToEveryone({ stones, current: 1 }), isOver: false, result: [0, 0] });
	});
});
