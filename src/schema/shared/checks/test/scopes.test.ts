import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { checkScopes } from '../scopes.ts';
import { addField, AGENT_FILE, as, exampleDefinitions, type Files, refusalOf } from '../../../sync/test/making.ts';

const FILES = { init: 'schema/init.json', main: 'schema/main.json', agent: AGENT_FILE };
const checkFile = ({ name, change }: { readonly name: keyof typeof FILES; readonly change?: (files: Files) => void }) => checkScopes({ file: FILES[name], definition: exampleDefinitions(change)[name] });

const DRAWS = 'it may be called only in the `value` of an assign';

it.each(['init', 'main', 'agent'] as const)('takes the %s.json of the example', (name) => {
	expect(Effect.runSync(checkFile({ name }))).toBeUndefined();
});

it('lets every extractor of main.json list the whole input', () => {
	expect(Effect.runSync(checkFile({ name: 'main', change: ({ main: { extractors } }) => {
		Object.assign(extractors.activeActors, as('[actorIndex, action.count, size(actors)]', 'actorIndex', 'action', 'actors'));
		Object.assign(extractors.info, as('Info(actorIndex + size(actors), action.count)', 'Info', 'actorIndex', 'action', 'actors'));
		Object.assign(extractors.views, as('actors.map(a, [View(actorIndex, action.count)])', 'View', 'actorIndex', 'action', 'actors'));
		Object.assign(extractors.audienceViews, as('[View(actorIndex + size(actors), action.count)]', 'View', 'actorIndex', 'action', 'actors'));
		Object.assign(extractors.isOver, as('actorIndex + action.count == size(actors)', 'actorIndex', 'action', 'actors'));
		Object.assign(extractors.result, as('actors.map(a, actorIndex + action.count)', 'actorIndex', 'action', 'actors'));
	} }))).toBeUndefined();
});

it('lets the extractor of an agent list the whole input', () => {
	expect(Effect.runSync(checkFile({ name: 'agent', change: ({ agent }) => {
		Object.assign(agent.extractors.action, as('Action(info.stones + actorIndex + size(actors))', 'Action', 'info', 'actorIndex', 'actors'));
	} }))).toBeUndefined();
});

it.each(['init', 'main', 'agent'] as const)('refuses drawing in a path and in a next of %s.json', (name) => {
	expect(refusalOf(checkFile({ name, change: ({ [name]: file, agent }) => {
		addField({ object: agent.context, name: 'scores', type: { type: 'array', items: { type: 'integer' } } });
		file.states.start.assigns = [{ path: as('ctx.scores[random(0, 1)]', 'ctx', 'random'), value: as('1') }];
		file.states.start.next = as('shuffle([1, 2])[0] == random(1, 2) ? to.final : to.final', 'shuffle', 'random', 'to');
	} }))).toEqual({
		file: FILES[name],
		mistakes: [
			{ path: 'states.start.assigns[0].path', message: `must not list "random": ${DRAWS}` },
			{ path: 'states.start.next', message: `must not list "random": ${DRAWS}` },
			{ path: 'states.start.next', message: `must not list "shuffle": ${DRAWS}` },
		],
	});
});

it('tells the mistakes of the paths of every state, then of the nexts, then of the extractors', () => {
	expect(refusalOf(checkFile({ name: 'main', change: ({ main: { states, extractors } }) => {
		for (const state of [states.take, states.goOn]) {
			state.assigns.push({ path: as('ctx.scores[random(0, 1)]', 'ctx', 'random'), value: as('1') });
			state.next = as('random(1, 2) == 1 ? to.final : to.final', 'random', 'to');
		}
		Object.assign(extractors.isOver, as('random(1, 2) == 1', 'random'));
	} })).mistakes.map(({ path }) => path)).toEqual([
		'states.take.assigns[3].path',
		'states.goOn.assigns[2].path',
		'states.take.next',
		'states.goOn.next',
		'extractors.isOver',
	]);
});

it('refuses drawing in an extractor of main.json', () => {
	expect(refusalOf(checkFile({ name: 'main', change: ({ main: { extractors } }) => {
		Object.assign(extractors.info, as('Info(random(1, 2), 0)', 'Info', 'random'));
		Object.assign(extractors.audienceViews, as('shuffle(ctx.views)', 'ctx', 'shuffle'));
	} }))).toEqual({
		file: FILES.main,
		mistakes: [
			{ path: 'extractors.info', message: `must not list "random": ${DRAWS}` },
			{ path: 'extractors.audienceViews', message: `must not list "shuffle": ${DRAWS}` },
		],
	});
});

it('refuses drawing in the extractor of an agent', () => {
	expect(refusalOf(checkFile({ name: 'agent', change: ({ agent }) => {
		Object.assign(agent.extractors.action, as('Action(random(1, 3))', 'Action', 'random'));
	} }))).toEqual({ file: AGENT_FILE, mistakes: [{ path: 'extractors.action', message: `must not list "random": ${DRAWS}` }] });
});
