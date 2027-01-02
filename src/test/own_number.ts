/**
 * Own Number: each actor is dealt a number that they alone see, and one after
 * another they guess that of the next actor. A right guess scores 1. A session
 * is over once each has guessed.
 *
 * The rules push a step with every number in it, and the three extractors make
 * of it what each viewer sees: an actor their own number, the audience 0,
 * which is nobody's, and the revealed views every number, in `numbers`, which
 * is empty for anyone else.
 */
import { agentOf, as, initOf, INT, listOf, mainOf, nothingToChoose, objectOf, refTo, type TestApp } from './schema_json.ts';

/** The action that guesses `number`. */
export const guess = (number: number) => ({ guess: number });

const Step = objectOf({ guessCount: INT, numbers: listOf(INT) });
const View = objectOf({ guessCount: INT, myNumber: INT, numbers: listOf(INT) });
const Action = objectOf({ guess: INT });
const Info = objectOf({ guessCount: INT, myNumber: INT });
const CONTEXT = objectOf({ numbers: listOf(INT), scores: listOf(INT), guessCount: INT, steps: listOf(refTo('Step')) });

const AGENT_CONTEXT = objectOf({});

const IS_OVER = 'ctx.guessCount >= size(actors)';

const mainFile = () => mainOf({
	$defs: { Action, Info, Step, View },
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.guessCount', 'ctx'), value: as('ctx.guessCount + 1', 'ctx') },
				{ path: as('ctx.scores[actorIndex]', 'ctx', 'actorIndex'), value: as('action.guess == ctx.numbers[(actorIndex + 1) % size(actors)] ? 1 : 0', 'action', 'ctx', 'actorIndex', 'actors') },
				{ path: as('ctx.steps', 'ctx'), value: as('[Step(ctx.guessCount, ctx.numbers)]', 'ctx', 'Step') },
			],
			next: as('to.final', 'to'),
		},
	},
	extractors: {
		activeActors: as(`${IS_OVER} ? [] : [ctx.guessCount]`, 'ctx', 'actors'),
		info: as('Info(ctx.guessCount, ctx.numbers[actorIndex])', 'ctx', 'actorIndex', 'Info'),
		views: as('actors.map(a, ctx.steps.map(step, View(step.guessCount, step.numbers[a], [])))', 'actors', 'ctx', 'View'),
		audienceViews: as('ctx.steps.map(step, View(step.guessCount, 0, []))', 'ctx', 'View'),
		revealedViews: as('ctx.steps.map(step, View(step.guessCount, 0, step.numbers))', 'ctx', 'View'),
		isOver: as(IS_OVER, 'ctx', 'actors'),
		result: as('ctx.scores', 'ctx'),
	},
});

const initFile = () => initOf({
	$defs: { Step },
	config: {},
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.numbers', 'ctx'), value: as('shuffle(actors.map(a, a + 1))', 'actors', 'shuffle') },
				{ path: as('ctx.scores', 'ctx'), value: as('actors.map(a, 0)', 'actors') },
				{ path: as('ctx.steps', 'ctx'), value: as('[Step(0, ctx.numbers)]', 'ctx', 'Step') },
			],
			next: as('to.final', 'to'),
		},
	},
});

/** Guesses the number after its own, or 1 after the highest. */
const guessesTheNext = () => agentOf({
	$defs: { Action, Info },
	context: AGENT_CONTEXT,
	states: { start: { assigns: [], next: as('to.final', 'to') } },
	action: as('Action(info.myNumber % size(actors) + 1)', 'info', 'actors', 'Action'),
});

/** Own Number, made anew each time, so that a test may change it. */
export const ownNumber = (): TestApp => structuredClone({
	title: 'Own Number',
	main: mainFile(),
	init: initFile(),
	initialContext: { numbers: [], scores: [], guessCount: 0, steps: [] },
	defaultConfig: {},
	configNames: {},
	agents: [{ name: 'Guesses the next', agent: guessesTheNext(), ...nothingToChoose(AGENT_CONTEXT), initialContext: {} }],
});
