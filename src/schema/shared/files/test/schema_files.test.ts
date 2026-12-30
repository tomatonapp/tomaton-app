import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { bytesOf, exampleApp, exampleFiles, refusalOf } from '../../../sync/test/making.ts';
import { readSchemaFiles } from '../schema_files.ts';

const BROKEN = bytesOf('{');
const { main, init, initialContext, agent, agentInitialContext } = exampleFiles();

it('gives the JSON of every file, and that of each agent by its number', () => {
	const second = { 'schema/agents/1/agent.json': bytesOf('1'), 'schema/agents/1/initial-context.json': bytesOf('2') };
	expect(Effect.runSync(readSchemaFiles({ files: exampleApp(second), agentCount: 2 }))).toEqual({
		main,
		init,
		initialContext,
		agents: [{ agent, initialContext: agentInitialContext }, { agent: 1, initialContext: 2 }],
	});
});

it('refuses the first file that cannot be read, those of the agents last', () => {
	const files = ['schema/main.json', 'schema/init.json', 'schema/initial-context.json', 'schema/agents/0/agent.json', 'schema/agents/0/initial-context.json'];
	for (const [index, file] of files.entries()) {
		const others = Object.fromEntries(files.slice(index).map((broken) => [broken, BROKEN]));
		expect(refusalOf(readSchemaFiles({ files: exampleApp(others), agentCount: 1 })).file).toBe(file);
	}
});
