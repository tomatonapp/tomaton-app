/**
 * All at Once: every actor is active in each scene, and names a number. One
 * from 1 to 5 is added to their score, and any other adds nothing. A session
 * is over after three scenes.
 *
 * The rules are run for each action, and only the last of a scene shows a
 * view, so the others show none.
 */
import { agentOf, as, initOf, INT, listOf, mainOf, objectOf, refTo, type TestApp } from './schema_json.ts';

/** The action that names `number`. */
export const nameNumber = (number: number) => ({ number });

const View = objectOf({ scenesPerformed: INT, scores: listOf(INT) });
const Action = objectOf({ number: INT });
const Info = objectOf({ scenesPerformed: INT, myScore: INT });
const CONTEXT = objectOf({ actionCount: INT, scores: listOf(INT), views: listOf(refTo('View')) });

const SCENES_PERFORMED = 'ctx.actionCount / size(actors)';
const IS_OVER = `${SCENES_PERFORMED} >= 3`;

const mainFile = () => mainOf({
	$defs: { Action, Info, View },
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.actionCount', 'ctx'), value: as('ctx.actionCount + 1', 'ctx') },
				{ path: as('ctx.scores[actorIndex]', 'ctx', 'actorIndex'), value: as('ctx.scores[actorIndex] + (action.number >= 1 && action.number <= 5 ? action.number : 0)', 'ctx', 'actorIndex', 'action') },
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
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.scores', 'ctx'), value: as('actors.map(a, 0)', 'actors') },
				{ path: as('ctx.views', 'ctx'), value: as('[View(0, ctx.scores)]', 'ctx', 'View') },
			],
			next: as('to.final', 'to'),
		},
	},
});

/** Names a number from 1 to 5 that it draws. */
const namesAny = () => agentOf({
	$defs: { Action, Info },
	context: objectOf({ number: INT }),
	states: { start: { assigns: [{ path: as('ctx.number', 'ctx'), value: as('random(1, 5)', 'random') }], next: as('to.final', 'to') } },
	action: as('Action(ctx.number)', 'ctx', 'Action'),
});

/** All at Once, made anew each time, so that a test may change it. */
export const allAtOnce = (): TestApp => structuredClone({
	title: 'All at Once',
	main: mainFile(),
	init: initFile(),
	initialContext: { actionCount: 0, scores: [], views: [] },
	agents: [{ name: 'Names any', agent: namesAny(), initialContext: { number: 0 } }],
});
