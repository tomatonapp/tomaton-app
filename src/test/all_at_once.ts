/**
 * All at Once: every actor is active in each scene, and names a number. One
 * from 1 to 5 is added to their score, and any other adds nothing. A session
 * is over after three scenes.
 *
 * It is the test app with something to choose, a field of each kind: after how
 * many scenes a session is over, what each actor's score starts at, and whether
 * any number is added. Its agent has one: the greatest number it names.
 *
 * The rules are run for each action, and only the last of a scene shows a
 * view, so the others show none.
 */
import { agentInitOf, agentOf, as, BOOL, initOf, INT, listOf, mainOf, objectOf, refTo, type TestApp } from './schema_json.ts';

/** The action that names `number`. */
export const nameNumber = (number: number) => ({ number });

const View = objectOf({ scenesPerformed: INT, scores: listOf(INT) });
const Action = objectOf({ number: INT });
const Info = objectOf({ scenesPerformed: INT, myScore: INT });
/** What `init.json` copies of its config is the last two. */
const CONTEXT = objectOf({ actionCount: INT, scores: listOf(INT), views: listOf(refTo('View')), sceneCount: INT, isAnyNumberAdded: BOOL });
const CONFIG = { sceneCount: { type: 'integer', minimum: 1, maximum: 5 }, startingScore: { type: 'string', enum: ['zero', 'own-index'] }, isAnyNumberAdded: BOOL } as const;

const SCENES_PERFORMED = 'ctx.actionCount / size(actors)';
const IS_OVER = `${SCENES_PERFORMED} >= ctx.sceneCount`;

const mainFile = () => mainOf({
	$defs: { Action, Info, View },
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.actionCount', 'ctx'), value: as('ctx.actionCount + 1', 'ctx') },
				{ path: as('ctx.scores[actorIndex]', 'ctx', 'actorIndex'), value: as('ctx.scores[actorIndex] + (ctx.isAnyNumberAdded || (action.number >= 1 && action.number <= 5) ? action.number : 0)', 'ctx', 'actorIndex', 'action') },
				{
					path: as('ctx.views', 'ctx'),
					value: as(`ctx.actionCount % size(actors) == 0 ? [View(${SCENES_PERFORMED}, ctx.scores)] : []`, 'ctx', 'actors', 'View'),
				},
			],
			next: as('to.final', 'to'),
		},
	},
	extractors: {
		activeActors: as(`${IS_OVER} ? [] : actors`, 'ctx', 'actors'),
		info: as(`Info(${SCENES_PERFORMED}, ctx.scores[actorIndex])`, 'ctx', 'actors', 'actorIndex', 'Info'),
		views: as('actors.map(a, ctx.views)', 'actors', 'ctx'),
		audienceViews: as('ctx.views', 'ctx'),
		revealedViews: as('[]'),
		isOver: as(IS_OVER, 'ctx', 'actors'),
		result: as('ctx.scores', 'ctx'),
	},
});

const initFile = () => initOf({
	$defs: { View },
	config: CONFIG,
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.sceneCount', 'ctx'), value: as('config.sceneCount', 'config') },
				{ path: as('ctx.isAnyNumberAdded', 'ctx'), value: as('config.isAnyNumberAdded', 'config') },
				{ path: as('ctx.scores', 'ctx'), value: as('actors.map(a, config.startingScore == "zero" ? 0 : a)', 'actors', 'config') },
				{ path: as('ctx.views', 'ctx'), value: as('[View(0, ctx.scores)]', 'ctx', 'View') },
			],
			next: as('to.final', 'to'),
		},
	},
});

const AGENT_CONTEXT = objectOf({ number: INT, greatestNumber: INT });

/** Names a number that it draws, from 1 to the greatest it was given. */
const namesAny = () => agentOf({
	$defs: { Action, Info },
	context: AGENT_CONTEXT,
	states: { start: { assigns: [{ path: as('ctx.number', 'ctx'), value: as('random(1, ctx.greatestNumber)', 'random', 'ctx') }], next: as('to.final', 'to') } },
	action: as('Action(ctx.number)', 'ctx', 'Action'),
});

const agentInitFile = () => agentInitOf({
	$defs: {},
	config: { greatestNumber: { type: 'integer', minimum: 1, maximum: 5 } },
	context: AGENT_CONTEXT,
	states: { start: { assigns: [{ path: as('ctx.greatestNumber', 'ctx'), value: as('config.greatestNumber', 'config') }], next: as('to.final', 'to') } },
});

/** All at Once, made anew each time, so that a test may change it. */
export const allAtOnce = (): TestApp => structuredClone({
	title: 'All at Once',
	main: mainFile(),
	init: initFile(),
	initialContext: { actionCount: 0, scores: [], views: [], sceneCount: 0, isAnyNumberAdded: false },
	defaultConfig: { sceneCount: 3, startingScore: 'zero', isAnyNumberAdded: false },
	configNames: {
		sceneCount: { name: 'Scenes' },
		startingScore: { name: 'A score starts at', values: { zero: 'Zero', 'own-index': "The actor's index" } },
		isAnyNumberAdded: { name: 'Any number is added' },
	},
	agents: [
		{
			name: 'Names any',
			agent: namesAny(),
			init: agentInitFile(),
			initialContext: { number: 0, greatestNumber: 0 },
			defaultConfig: { greatestNumber: 5 },
			configNames: { greatestNumber: { name: 'The greatest number' } },
		},
	],
});
