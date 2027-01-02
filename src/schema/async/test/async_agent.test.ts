import { type CelObject, extract, implementationsOf, makeTomaton, proceed } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { makeSyncFunctions } from '../../shared/functions/functions.ts';
import { seedRandom } from '../../shared/functions/random.ts';
import { validateAsyncAgent } from '../async_agent.ts';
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
	expect(Effect.runSync(validateAsyncAgent(given({ files: exampleFiles() })))).toBeUndefined();
});

it('refuses an info in place of the view, as an agent of a sync app is given', () => {
	const files = exampleFiles(({ agent }) => {
		agent.states.start.assigns = [];
		agent.$defs.Info = agent.$defs.View;
		agent.input.properties = { actors: agent.input.properties.actors, actorIndex: agent.input.properties.actorIndex, info: { $ref: '#/$defs/Info' } };
		agent.input.required = ['actors', 'actorIndex', 'info'];
	});
	expect(refusalOf(validateAsyncAgent(given({ files })))).toEqual({
		file: 'schema/agents/0/agent.json',
		mistakes: [{ path: 'input.properties.view', message: 'is missing' }, { path: 'input.properties.info', message: 'is not taken here' }],
	});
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
		['agent.json: $defs.View', ({ agent }) => addField({ object: agent.$defs.View, name: 'more', type: { type: 'integer' } })],
		['agent.json: extractors.action', ({ agent }) => {
			Object.assign(agent.extractors.action, as('Action(random(0, 1))', 'Action', 'random'));
		}],
		['init.json: input.properties.more', ({ agentInit }) => addField({ object: agentInit.input, name: 'more', type: { type: 'integer' } })],
		['initial-context.json: step', ({ agentInitialContext }) => {
			agentInitialContext.step = 'far';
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
		const { file, mistakes: told } = refusalOf(validateAsyncAgent(given({ files, number: 3 })));
		expect(told.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/agents/3/${path}`]);
	});
});

it('takes part in a whole session of the example, which goes by ticks to its last', () => {
	const { init, agent } = exampleDefinitions();
	const { initialContext, defaultConfig, agentInitialContext } = exampleFiles();
	const functions = implementationsOf(makeSyncFunctions({ state: seedRandom([1, 2, 3, 4]) }));
	const tomaton = makeTomaton({ definition: main, functions });
	const acting = makeTomaton({ definition: agent, functions });
	const actors = [0, 1];
	const sessionMilliseconds = 10_000;

	/** The action the agent chooses for `actorIndex` from the view that actor is shown. */
	const chooseAction = ({ actorIndex, view }: { readonly actorIndex: number; readonly view: CelObject }): CelObject => {
		const input = { actors, actorIndex, view };
		return extract({ tomaton: acting, context: proceed({ tomaton: acting, context: agentInitialContext, input }), input, extractors: ['action'] }).action as CelObject;
	};

	let context = proceed({ tomaton: makeTomaton({ definition: init, functions }), context: initialContext, input: { config: defaultConfig, actors, sessionMilliseconds } });
	let actions: ReadonlyArray<CelObject> = [];
	let elapsedMilliseconds = 0;
	let isOver = false;
	while (!isOver) {
		elapsedMilliseconds += 30;
		const input = { actors, actions, elapsedMilliseconds, sessionMilliseconds };
		context = proceed({ tomaton, context, input });
		const read = extract({ tomaton, context, input, extractors: ['views', 'isOver'] });
		const views = read.views as ReadonlyArray<CelObject>;
		// Actor 1 sends nothing, and stays where it is.
		actions = [{ actorIndex: 0, action: chooseAction({ actorIndex: 0, view: views[0] ?? {} }) }];
		isOver = read.isOver === true || elapsedMilliseconds >= sessionMilliseconds;
	}
	expect(elapsedMilliseconds).toBe(10_020);
	const [followed, stayed] = context.scores as [number, number];
	expect(followed).toBeGreaterThan(250);
	expect(followed).toBeGreaterThan(stayed);
});
