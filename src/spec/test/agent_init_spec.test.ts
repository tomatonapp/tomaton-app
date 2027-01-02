import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { expect, it } from 'vitest';
import { exampleFiles as asyncExampleFiles } from '../../schema/async/test/making.ts';
import { addField, exampleFiles, type Files } from '../../schema/sync/test/making.ts';
import { allAtOnce } from '../../test/test_app.ts';
import { makeAgentInitSpec } from '../agent_init_spec.ts';

const takesAgentInit = new Ajv2020().compile(makeAgentInitSpec());

it('has in spec/ what the code gives: `npm run spec` writes it again', () => {
	expect(JSON.parse(readFileSync(new URL('../../../spec/agent-init.schema.json', import.meta.url), 'utf8'))).toEqual(makeAgentInitSpec());
});

it('takes that of an agent of an app of either type, with something to choose and with nothing', () => {
	expect([exampleFiles().agentInit, asyncExampleFiles().agentInit, allAtOnce().agents[0]?.init].map((init) => takesAgentInit(init))).toEqual([true, true, true]);
});

it.each<readonly [string, (files: Files) => void]>([
	['extractors', ({ agentInit }) => {
		agentInit.extractors = {};
	}],
	['no `Config`', ({ agentInit }) => {
		delete agentInit.$defs.Config;
	}],
	['an input too many', ({ agentInit }) => addField({ object: agentInit.input, name: 'info', type: { type: 'integer' } })],
])('refuses %s', (_, change) => {
	expect(takesAgentInit(exampleFiles(change).agentInit)).toBe(false);
});
