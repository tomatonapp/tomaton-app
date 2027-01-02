import { type CelObject, extract, implementationsOf, makeTomaton, proceed } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { makeSyncFunctions } from '../../shared/functions/functions.ts';
import { seedRandom } from '../../shared/functions/random.ts';
import { checkAsyncInit, checkAsyncMain, readAsyncMain } from '../async_tomatons.ts';
import { addField, as, exampleDefinitions, exampleFiles, type Files, refusalOf } from './making.ts';

/** `checkAsyncInit` on the example's files after `change`. */
const checkInitAfter = (change?: (files: Files) => void) => checkAsyncInit({ given: exampleFiles(change).init, main: exampleDefinitions().main });

describe('checkAsyncMain', () => {
	it('takes that of the example, and gives nothing', () => {
		expect(Effect.runSync(checkAsyncMain(exampleDefinitions().main))).toBeUndefined();
	});

	it.each<readonly [string, (files: Files) => void]>([
		['input.properties.more', ({ main }) => addField({ object: main.input, name: 'more', type: { type: 'integer' } })],
		['extractors.more', ({ main }) => {
			main.extractors.more = main.extractors.isOver;
		}],
		['extractors.revealedView', ({ main }) => {
			delete main.extractors.revealedView;
		}],
		['$defs.ActorAction', ({ main }) => addField({ object: main.$defs.ActorAction, name: 'more', type: { type: 'integer' } })],
		['extractors.isOver', ({ main }) => {
			Object.assign(main.extractors.isOver, as('random(0, 1) == 0', 'random'));
		}],
	])('refuses a mistake at %s', (path, change) => {
		const { file, mistakes } = refusalOf(checkAsyncMain(exampleDefinitions(change).main));
		expect(mistakes.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/main.json: ${path}`]);
	});
});

describe('readAsyncMain', () => {
	it('gives the definition of the example', () => {
		expect(Effect.runSync(readAsyncMain(exampleFiles().main))).toEqual(exampleDefinitions().main);
	});

	it('refuses JSON that is no tomaton, and a tomaton that is no main.json', () => {
		expect(refusalOf(readAsyncMain({})).file).toBe('schema/main.json');
		const { main } = exampleFiles(({ main: changed }) => {
			changed.extractors.more = changed.extractors.isOver;
		});
		expect(refusalOf(readAsyncMain(main))).toMatchObject({ file: 'schema/main.json', mistakes: [{ path: 'extractors.more' }] });
	});

	it('tells an `ActorAction` that is missing at its place, and not the input that refers to it', () => {
		const { main } = exampleFiles(({ main: { $defs } }) => {
			delete $defs.ActorAction;
		});
		expect(refusalOf(readAsyncMain(main)).mistakes.map(({ path }) => path)).toEqual(['$defs.ActorAction']);
	});
});

describe('checkAsyncInit', () => {
	it('takes that of the example, and gives nothing', () => {
		expect(Effect.runSync(checkInitAfter())).toBeUndefined();
	});

	it.each<readonly [string, (files: Files) => void]>([
		['initialContext', ({ init }) => {
			init.initialContext = {};
		}],
		['input.properties.elapsedMilliseconds', ({ init }) => addField({ object: init.input, name: 'elapsedMilliseconds', type: { type: 'integer' } })],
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
	const sessionMilliseconds = 10_000;
	const prepared = proceed({ tomaton: makeTomaton({ definition: init, functions }), context: exampleFiles().initialContext, input: { actors, sessionMilliseconds, config: exampleFiles().defaultConfig } });
	const read = ({ context, elapsedMilliseconds }: { readonly context: CelObject; readonly elapsedMilliseconds: number }) =>
		extract({ tomaton, context, input: { actors, actions: [], elapsedMilliseconds, sessionMilliseconds }, extractors: ['views', 'audienceView', 'revealedView', 'isOver', 'result'] });
	const performTick = ({ context, elapsedMilliseconds = 30, actions = [] }: { readonly context: CelObject; readonly elapsedMilliseconds?: number; readonly actions?: ReadonlyArray<CelObject> }) =>
		proceed({ tomaton, context, input: { actors, actions, elapsedMilliseconds, sessionMilliseconds } });

	it('shows everyone one view at the start, which hides when the lantern jumps, and reveals it apart', () => {
		const { lantern, jumpsAt } = prepared;
		const view = { places: [0, 1], lantern, jumpsAt: -1, scores: [0, 0] };
		expect(read({ context: prepared, elapsedMilliseconds: 0 })).toEqual({ views: [view, view], audienceView: view, revealedView: { ...view, jumpsAt }, isOver: false, result: [0, 0] });
	});

	it('takes every action of a tick in one run, in any order, and runs with none', () => {
		const context = { ...prepared, lantern: 1, jumpsAt: 9_000 };
		const actions = [{ actorIndex: 1, action: { step: -1 } }, { actorIndex: 0, action: { step: 1 } }];
		expect(performTick({ context, actions })).toMatchObject({ places: [1, 0], scores: [1, 0] });
		expect(performTick({ context, actions: [...actions].reverse() })).toMatchObject({ places: [1, 0], scores: [1, 0] });
		expect(performTick({ context })).toMatchObject({ places: [0, 1], scores: [0, 1] });
	});

	it('reads the time in its input', () => {
		const context = { ...prepared, jumpsAt: 60 };
		expect(performTick({ context, elapsedMilliseconds: 30 }).jumpsAt).toBe(60);
		expect(performTick({ context, elapsedMilliseconds: 60 }).jumpsAt).toBeGreaterThan(60);
	});
});
