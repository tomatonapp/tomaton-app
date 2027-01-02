import { expect, it } from 'vitest';
import { agentFilesOf } from '../file_paths.ts';

it('gives an agent a folder of its own, by its number', () => {
	expect(agentFilesOf(12)).toEqual({
		agent: 'schema/agents/12/agent.json',
		init: 'schema/agents/12/init.json',
		initialContext: 'schema/agents/12/initial-context.json',
		defaultConfig: 'schema/agents/12/default-config.json',
	});
});
