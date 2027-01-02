/**
 * Pick Up: actors take cards one after another from a shuffled deck of six,
 * and the ranks they take are their score. An action of 1 to 3 takes as many
 * cards, or what is left of the deck, and any other takes none. A session is
 * over when the deck is empty, or after 20 actions.
 *
 * One action goes through a state again and again, once for each card, and
 * shows a view of each. Everyone sees the same views.
 */
import { agentOf, as, BOOL, initOf, INT, listOf, mainOf, nothingToChoose, objectOf, refTo, STRING, type TestApp } from './schema_json.ts';

/** The action that takes `count` cards. */
export const take = (count: number) => ({ count });

/** The action that takes no card. */
export const PASS = take(0);

const Card = objectOf({ rank: INT, suit: STRING });
const View = objectOf({ currentActorIndex: INT, deckSize: INT, hands: listOf(listOf(refTo('Card'))) });
const Action = objectOf({ count: INT });
const Info = objectOf({ isCurrentActor: BOOL, deckSize: INT, myScore: INT });

const CONTEXT = objectOf({
	deck: listOf(refTo('Card')),
	hands: listOf(listOf(refTo('Card'))),
	scores: listOf(INT),
	currentActorIndex: INT,
	toTake: INT,
	actionCount: INT,
	views: listOf(refTo('View')),
});

const VIEW_NOW = 'View(ctx.currentActorIndex, size(ctx.deck), ctx.hands)';
const PUSH_VIEW = { path: as('ctx.views', 'ctx'), value: as(`ctx.views + [${VIEW_NOW}]`, 'ctx', 'View') };
const IS_OVER = 'size(ctx.deck) == 0 || ctx.actionCount >= 20';

const mainFile = () => mainOf({
	$defs: { Card, Action, Info, View },
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.views', 'ctx'), value: as('[]') },
				{ path: as('ctx.actionCount', 'ctx'), value: as('ctx.actionCount + 1', 'ctx') },
				{ path: as('ctx.toTake', 'ctx'), value: as('[1, 2, 3].filter(n, n <= action.count && action.count <= 3 && n <= size(ctx.deck)).size()', 'action', 'ctx') },
			],
			next: as('ctx.toTake > 0 ? to.deal : to.goOn', 'ctx', 'to'),
		},
		deal: {
			assigns: [
				{ path: as('ctx.hands[actorIndex]', 'ctx', 'actorIndex'), value: as('ctx.hands[actorIndex] + [ctx.deck[0]]', 'ctx', 'actorIndex') },
				{ path: as('ctx.scores[actorIndex]', 'ctx', 'actorIndex'), value: as('ctx.scores[actorIndex] + ctx.deck[0].rank', 'ctx', 'actorIndex') },
				{ path: as('ctx.deck', 'ctx'), value: as('ctx.deck.filter(card, card != ctx.deck[0])', 'ctx') },
				{ path: as('ctx.toTake', 'ctx'), value: as('ctx.toTake - 1', 'ctx') },
				PUSH_VIEW,
			],
			next: as('ctx.toTake > 0 ? to.deal : to.goOn', 'ctx', 'to'),
		},
		goOn: {
			assigns: [{ path: as('ctx.currentActorIndex', 'ctx'), value: as('(ctx.currentActorIndex + 1) % size(actors)', 'ctx', 'actors') }, PUSH_VIEW],
			next: as('to.final', 'to'),
		},
	},
	extractors: {
		activeActors: as(`${IS_OVER} ? [] : [ctx.currentActorIndex]`, 'ctx'),
		info: as('Info(ctx.currentActorIndex == actorIndex, size(ctx.deck), ctx.scores[actorIndex])', 'ctx', 'actorIndex', 'Info'),
		views: as('actors.map(a, ctx.views)', 'actors', 'ctx'),
		audienceViews: as('ctx.views', 'ctx'),
		revealedViews: as('[]'),
		isOver: as(IS_OVER, 'ctx'),
		result: as('ctx.scores', 'ctx'),
	},
});

const initFile = () => initOf({
	$defs: { Card, View },
	config: {},
	context: CONTEXT,
	states: {
		start: {
			assigns: [
				{ path: as('ctx.deck', 'ctx'), value: as('shuffle(ctx.deck)', 'ctx', 'shuffle') },
				{ path: as('ctx.hands', 'ctx'), value: as('actors.map(a, [])', 'actors') },
				{ path: as('ctx.scores', 'ctx'), value: as('actors.map(a, 0)', 'actors') },
				PUSH_VIEW,
			],
			next: as('to.final', 'to'),
		},
	},
});

const AGENT_CONTEXT = objectOf({ askedCount: INT });

/** Takes one card each time, and counts how often it was asked, which only a context that is kept can hold. */
const takesOne = () => agentOf({
	$defs: { Action, Info },
	context: AGENT_CONTEXT,
	states: { start: { assigns: [{ path: as('ctx.askedCount', 'ctx'), value: as('ctx.askedCount + 1', 'ctx') }], next: as('to.final', 'to') } },
	action: as('Action(1)', 'Action'),
});

/** Is valid, and fails whenever it is asked, since it divides by zero. */
const fails = () => agentOf({
	$defs: { Action, Info },
	context: AGENT_CONTEXT,
	states: { start: { assigns: [{ path: as('ctx.askedCount', 'ctx'), value: as('1 / ctx.askedCount', 'ctx') }], next: as('to.final', 'to') } },
	action: as('Action(1)', 'Action'),
});

/** Pick Up, made anew each time, so that a test may change it. Agent 0 takes one card, and the rules of agent 1 fail. */
export const pickUp = (): TestApp => structuredClone({
	title: 'Pick Up',
	main: mainFile(),
	init: initFile(),
	initialContext: { deck: [1, 2, 3, 4, 5, 6].map((rank) => ({ rank, suit: 'hearts' })), hands: [], scores: [], currentActorIndex: 0, toTake: 0, actionCount: 0, views: [] },
	defaultConfig: {},
	configNames: {},
	agents: [
		{ name: 'Takes one', agent: takesOne(), ...nothingToChoose(AGENT_CONTEXT), initialContext: { askedCount: 0 } },
		{ name: 'Fails', agent: fails(), ...nothingToChoose(AGENT_CONTEXT), initialContext: { askedCount: 0 } },
	],
});
