import { type CelObject, extract, implementationsOf, makeTomaton, proceed } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { makeSyncFunctions } from '../../shared/functions/functions.ts';
import { seedRandom } from '../../shared/functions/random.ts';
import { validateSyncAgent } from '../sync_agent.ts';
import { addField, as, exampleDefinitions, exampleFiles, type Files, refusalOf } from './making.ts';

const { main } = exampleDefinitions();
const given = ({ files: { agent, agentInit, agentInitialContext, agentDefaultConfig }, number = 0 }: { readonly files: Files; readonly number?: number }) => ({
	agent,
	init: agentInit,
	initialContext: agentInitialContext,
	defaultConfig: agentDefaultConfig,
	main,
	number,
});

it('takes the agent of the example, and gives nothing', () => {
	expect(Effect.runSync(validateSyncAgent(given({ files: exampleFiles() })))).toBeUndefined();
});

it('takes an agent with nothing to keep, which builds its action from the info', () => {
	const files = exampleFiles(({ agent, agentInit }) => {
		agent.context = { type: 'object', properties: {}, required: [], additionalProperties: false };
		agentInit.context = agent.context;
		agent.states = { start: { assigns: [], next: as('to.final', 'to') } };
		Object.assign(agent.extractors.action, as('Action(info.stones > 3 ? 3 : info.stones)', 'Action', 'info'));
	});
	expect(Effect.runSync(validateSyncAgent({ ...given({ files }), initialContext: {} }))).toBeUndefined();
});

describe('the checks, in order', () => {
	/** A mistake for each check, the first check's first, and where each is told. */
	const mistakes: ReadonlyArray<readonly [string, (files: Files) => void]> = [
		['agent.json: functions', ({ agent }) => {
			agent.functions = {};
		}],
		['agent.json: states.start.next', ({ agent }) => {
			agent.states.start.next = as('to.nowhere', 'to');
		}],
		['agent.json: input.properties.more', ({ agent }) => addField({ object: agent.input, name: 'more', type: { type: 'integer' } })],
		['agent.json: extractors.more', ({ agent }) => {
			agent.extractors.more = agent.extractors.action;
		}],
		['agent.json: $defs.Info', ({ agent }) => addField({ object: agent.$defs.Info, name: 'more', type: { type: 'integer' } })],
		['agent.json: extractors.action', ({ agent }) => {
			Object.assign(agent.extractors.action, as('Action(random(1, 3))', 'Action', 'random'));
		}],
		['init.json: input.properties.more', ({ agentInit }) => addField({ object: agentInit.input, name: 'more', type: { type: 'integer' } })],
		['initial-context.json: count', ({ agentInitialContext }) => {
			agentInitialContext.count = 'many';
		}],
		['default-config.json: more', ({ agentDefaultConfig }) => {
			agentDefaultConfig.more = true;
		}],
	];

	it.each(mistakes.map(([path], index) => ({ path, index })))('tells $path before those of the checks after it, in the folder of the agent', ({ path, index }) => {
		const files = exampleFiles((changed) => {
			for (const [, change] of mistakes.slice(index)) {
				change(changed);
			}
		});
		const { file, mistakes: told } = refusalOf(validateSyncAgent(given({ files, number: 3 })));
		expect(told.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/agents/3/${path}`]);
	});
});

it('takes part in a whole session of the example', () => {
	const { init, agent } = exampleDefinitions();
	const { initialContext, defaultConfig, agentInitialContext } = exampleFiles();
	const functions = implementationsOf(makeSyncFunctions({ state: seedRandom([1, 2, 3, 4]) }));
	const tomaton = makeTomaton({ definition: main, functions });
	const acting = makeTomaton({ definition: agent, functions });
	const actors = [0, 1];
	const contextsOfAgents = [agentInitialContext, agentInitialContext];
	const read = (context: CelObject, actorIndex: number) =>
		extract({ tomaton, context, input: { actors, actorIndex, action: { count: 0 } }, extractors: ['activeActors', 'info', 'isOver', 'result'] });

	let context = proceed({ tomaton: makeTomaton({ definition: init, functions }), context: initialContext, input: { config: defaultConfig, actors } });
	for (let calls = 0; calls < 20 && !read(context, -1).isOver; calls++) {
		const [actorIndex] = read(context, -1).activeActors as [number];
		const input = { actors, actorIndex, info: read(context, actorIndex).info };
		const contextOfAgent = proceed({ tomaton: acting, context: contextsOfAgents[actorIndex] ?? {}, input });
		contextsOfAgents[actorIndex] = contextOfAgent;
		const { action } = extract({ tomaton: acting, context: contextOfAgent, input, extractors: ['action'] });
		const stones = context.stones as number;
		context = proceed({ tomaton, context, input: { actors, actorIndex, action } });
		// An action that is not allowed takes no stone.
		expect(context.stones).toBeLessThan(stones);
	}
	const { isOver, result } = read(context, -1);
	expect(isOver).toBe(true);
	expect([...(result as ReadonlyArray<number>)].sort()).toEqual([0, 1]);
});
