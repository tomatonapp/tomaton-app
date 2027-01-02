import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { addField, as, exampleDefinitions, exampleFiles, type Files, refusalOf } from '../../sync/test/making.ts';
import { checkAgentInit } from '../agent_init.ts';

/** `checkAgentInit` on the init.json of the example's agent after `change`, held to its agent.json as it is. */
const checkAfter = ({ change, number = 0 }: { readonly change?: (files: Files) => void; readonly number?: number } = {}) =>
	checkAgentInit({ given: exampleFiles(change).agentInit, agent: exampleDefinitions().agent, number });

it('takes that of the example, and gives nothing', () => {
	expect(Effect.runSync(checkAfter())).toBeUndefined();
});

describe('the checks, in order', () => {
	/** A mistake for each check, the first check's first, and where each is told. */
	const mistakes: ReadonlyArray<readonly [string, (files: Files) => void]> = [
		['extractors', ({ agentInit }) => {
			agentInit.extractors = {};
		}],
		['input.properties.info', ({ agentInit }) => addField({ object: agentInit.input, name: 'info', type: { type: 'integer' } })],
		['$defs.Config.properties.name', ({ agentInit }) => addField({ object: agentInit.$defs.Config, name: 'name', type: { type: 'string' } })],
		['context', ({ agentInit }) => addField({ object: agentInit.context, name: 'more', type: { type: 'integer' } })],
		['states.start.next', ({ agentInit }) => {
			agentInit.states.start.next = as('random(0, 1) == 0 ? to.final : to.final', 'random', 'to');
		}],
	];

	it.each(mistakes.map(([path], index) => ({ path, index })))('tells $path before those of the checks after it, in the folder of the agent', ({ path, index }) => {
		const change = (files: Files): void => {
			for (const [, changeOne] of mistakes.slice(index)) {
				changeOne(files);
			}
		};
		const { file, mistakes: told } = refusalOf(checkAfter({ change, number: 3 }));
		expect(told.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/agents/3/init.json: ${path}`]);
	});
});
