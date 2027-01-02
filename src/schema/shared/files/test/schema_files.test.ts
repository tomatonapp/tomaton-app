import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { bytesOf, exampleApp, exampleFiles, refusalOf } from '../../../sync/test/making.ts';
import { readSchemaFiles } from '../schema_files.ts';

const BROKEN = bytesOf('{');
const { main, init, initialContext, defaultConfig, agent, agentInit, agentInitialContext, agentDefaultConfig } = exampleFiles();

it('gives the JSON of every file, and that of each agent by its number', () => {
	const second = {
		'schema/agents/1/agent.json': bytesOf('1'),
		'schema/agents/1/init.json': bytesOf('2'),
		'schema/agents/1/initial-context.json': bytesOf('3'),
		'schema/agents/1/default-config.json': bytesOf('4'),
	};
	expect(Effect.runSync(readSchemaFiles({ files: exampleApp(second), agentCount: 2 }))).toEqual({
		main,
		init,
		initialContext,
		defaultConfig,
		agents: [{ agent, init: agentInit, initialContext: agentInitialContext, defaultConfig: agentDefaultConfig }, { agent: 1, init: 2, initialContext: 3, defaultConfig: 4 }],
	});
});

it('refuses the first file that cannot be read, those of the agents last', () => {
	const files = [
		...['main.json', 'init.json', 'initial-context.json', 'default-config.json'].map((name) => `schema/${name}`),
		...['agent.json', 'init.json', 'initial-context.json', 'default-config.json'].map((name) => `schema/agents/0/${name}`),
	];
	for (const [index, file] of files.entries()) {
		const others = Object.fromEntries(files.slice(index).map((broken) => [broken, BROKEN]));
		expect(refusalOf(readSchemaFiles({ files: exampleApp(others), agentCount: 1 })).file).toBe(file);
	}
});
