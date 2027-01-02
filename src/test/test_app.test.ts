/** The test apps are valid, and a session of each goes from its start to its end, whatever its actors send. */
import { type CelObject, extractEffect, proceedEffect, type Tomaton } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { validateApp } from '../validate_app.ts';
import { makeSyncTomaton } from '../schema/shared/make_sync_tomaton.ts';
import { seedRandom } from '../schema/shared/functions/random.ts';
import type { Config } from '../schema/shared/config/validate_config.ts';
import { allAtOnce, bytesOf, changedApp, guess, nameNumber, ownNumber, PASS, pickUp, take, type TestAgent, type TestApp, validApp, wholeAppOf } from './test_app.ts';

const APPS = { pickUp, allAtOnce, ownNumber };

/** An actor's view, or anything else that an extractor gives. */
type Value = any;

const source = { state: seedRandom([1, 2, 3, 4]) };
const tomatonOf = (given: object): Tomaton => Effect.runSync(makeSyncTomaton({ given, source }));

/** Runs a session of `app` among `actorCount` actors to its end, all of whom send what `actionOf` gives from their info, with `config` chosen. Gives the views of each call, `views`, `audienceViews` and `revealedViews`, and the result. */
const runSession = ({ app, config = app.defaultConfig, actorCount, actionOf }: { readonly app: TestApp; readonly config?: Config; readonly actorCount: number; readonly actionOf: (given: { readonly actorIndex: number; readonly info: Value }) => CelObject }) => {
	const tomaton = tomatonOf(app.main);
	const actors = Array.from({ length: actorCount }, (_, actorIndex) => actorIndex);
	const read = ({ context, actorIndex = -1, extractors }: { readonly context: CelObject; readonly actorIndex?: number; readonly extractors: ReadonlyArray<string> }): Value =>
		Effect.runSync(extractEffect({ tomaton, context, input: { actors, actorIndex, action: actionOf({ actorIndex: 0, info: {} }) }, extractors }));

	let context = Effect.runSync(proceedEffect({ tomaton: tomatonOf(app.init), context: app.initialContext, input: { actors, config } }));
	const shown = [read({ context, extractors: ['views', 'audienceViews', 'revealedViews'] })];
	for (let scenes = 0; !read({ context, extractors: ['isOver'] }).isOver; scenes++) {
		expect(scenes).toBeLessThan(100);
		const { activeActors } = read({ context, extractors: ['activeActors'] });
		expect(activeActors.length).toBeGreaterThan(0);
		const actions = activeActors.map((actorIndex: number) => ({ actorIndex, action: actionOf({ actorIndex, info: read({ context, actorIndex, extractors: ['info'] }).info }) }));
		for (const { actorIndex, action } of actions) {
			context = Effect.runSync(proceedEffect({ tomaton, context, input: { actors, actorIndex, action } }));
			shown.push(read({ context, extractors: ['views', 'audienceViews', 'revealedViews'] }));
		}
	}
	const { activeActors, result } = read({ context, extractors: ['activeActors', 'result'] });
	expect(activeActors).toEqual([]);
	expect(result).toHaveLength(actorCount);
	return { shown, result };
};

const askAgent = ({ app, number, info, config }: { readonly app: TestApp; readonly number: number; readonly info: CelObject; readonly config?: Config }) => {
	const { agent, init, initialContext, defaultConfig } = app.agents[number] as TestAgent;
	const ownInput = { actors: [0, 1], actorIndex: 0 };
	const input = { ...ownInput, info };
	const tomaton = tomatonOf(agent);
	return proceedEffect({ tomaton: tomatonOf(init), context: initialContext, input: { ...ownInput, config: config ?? defaultConfig } }).pipe(
		Effect.flatMap((context) => proceedEffect({ tomaton, context, input })),
		Effect.flatMap((context) => extractEffect({ tomaton, context, input, extractors: ['action'] }).pipe(Effect.map(({ action }) => ({ context, action })))),
	);
};

describe('the whole apps', () => {
	it('are valid, with all that an app may leave out and with none of it', () => {
		for (const files of [validApp(), ...Object.values(APPS).map((makeApp) => wholeAppOf(makeApp()))]) {
			expect(Effect.runSync(validateApp(files))).toBeUndefined();
		}
	});

	it('are made anew each time, so that a test may change one', () => {
		for (const makeApp of Object.values(APPS)) {
			const changed = makeApp();
			changed.main.states.start.assigns.length = 0;
			expect(makeApp()).not.toEqual(changed);
		}
	});

	it('have the files a test puts in, and lack those it takes out', () => {
		const files = changedApp({ 'frontend/script.js': bytesOf('new'), 'frontend/styles.css': undefined });
		expect(files.get('frontend/script.js')).toEqual(bytesOf('new'));
		expect(files.has('frontend/styles.css')).toBe(false);
		expect(files.size).toBe(validApp().size - 1);
	});
});

describe('a session', () => {
	const numbers = [0, 1, 3, 4, -1, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER];
	const sessions = [2, 3, 4].flatMap((actorCount) => numbers.map((number) => ({ actorCount, number })));

	it.each(sessions)('of each app comes to its end among $actorCount actors who send $number', ({ actorCount, number }) => {
		runSession({ app: pickUp(), actorCount, actionOf: () => take(number) });
		runSession({ app: allAtOnce(), actorCount, actionOf: () => nameNumber(number) });
		runSession({ app: ownNumber(), actorCount, actionOf: () => guess(number) });
	});

	it('of Pick Up shows a view of each card that an action takes, and scores the ranks', () => {
		const { shown, result } = runSession({ app: pickUp(), actorCount: 2, actionOf: () => take(2) });
		expect(shown.map(({ audienceViews }) => audienceViews.length)).toEqual([1, 3, 3, 3]);
		expect(shown.at(-1).audienceViews.at(-1)).toMatchObject({ deckSize: 0 });
		expect(result[0] + result[1]).toBe(1 + 2 + 3 + 4 + 5 + 6);
	});

	it('of Pick Up is over after 20 actions that take no card', () => {
		const { shown, result } = runSession({ app: pickUp(), actorCount: 2, actionOf: () => PASS });
		expect(shown).toHaveLength(21);
		expect(result).toEqual([0, 0]);
	});

	it('of All at Once shows a view after the last action of a scene alone', () => {
		const { shown, result } = runSession({ app: allAtOnce(), actorCount: 3, actionOf: ({ actorIndex }) => nameNumber(actorIndex + 1) });
		expect(shown.map(({ audienceViews }) => audienceViews.length)).toEqual([1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
		expect(result).toEqual([3, 6, 9]);
	});

	it('of All at Once goes as its config says: how many scenes it has, what a score starts at, and whether any number is added', () => {
		const config = { sceneCount: 1, startingScore: 'own-index', isAnyNumberAdded: true };
		const { shown, result } = runSession({ app: allAtOnce(), config, actorCount: 2, actionOf: () => nameNumber(7) });
		expect(shown).toHaveLength(3);
		expect(result).toEqual([7, 8]);
	});

	it('of Pick Up and of All at Once, which hide nothing, has no revealed views', () => {
		for (const { shown } of [runSession({ app: pickUp(), actorCount: 2, actionOf: () => take(2) }), runSession({ app: allAtOnce(), actorCount: 2, actionOf: () => nameNumber(1) })]) {
			expect(shown.flatMap(({ revealedViews }) => revealedViews)).toEqual([]);
		}
	});

	it('of Own Number shows each actor their own number, the audience none and the revealed views every one', () => {
		const { shown } = runSession({ app: ownNumber(), actorCount: 4, actionOf: () => guess(1) });
		const [{ views }] = shown;
		const dealt = views.map(([view]: Value) => view.myNumber);
		expect([...dealt].sort()).toEqual([1, 2, 3, 4]);
		for (const [guessCount, call] of shown.entries()) {
			expect(call).toEqual({
				views: dealt.map((myNumber: number) => [{ guessCount, myNumber, numbers: [] }]),
				audienceViews: [{ guessCount, myNumber: 0, numbers: [] }],
				revealedViews: [{ guessCount, myNumber: 0, numbers: dealt }],
			});
		}
	});
});

describe('the agents', () => {
	const infoOfPickUp = { isCurrentActor: true, deckSize: 6, myScore: 0 };

	it('of Pick Up are one that takes one card and counts what it was asked, and one whose rules fail', () => {
		expect(Effect.runSync(askAgent({ app: pickUp(), number: 0, info: infoOfPickUp }))).toEqual({ context: { askedCount: 1 }, action: take(1) });
		expect(Effect.runSync(Effect.flip(askAgent({ app: pickUp(), number: 1, info: infoOfPickUp })))).toMatchObject({ _tag: 'TomatonFailed', path: 'states.start.assigns[0].value' });
	});

	it('of the other apps send an action of their app', () => {
		const { action: { number } } = Effect.runSync(askAgent({ app: allAtOnce(), number: 0, info: { scenesPerformed: 0, myScore: 0 } })) as Value;
		expect([1, 2, 3, 4, 5]).toContain(number);
		expect(Effect.runSync(askAgent({ app: allAtOnce(), number: 0, info: { scenesPerformed: 0, myScore: 0 }, config: { greatestNumber: 1 } })).action).toEqual(nameNumber(1));
		expect(Effect.runSync(askAgent({ app: ownNumber(), number: 0, info: { guessCount: 0, myNumber: 2 } })).action).toEqual(guess(1));
	});
});
