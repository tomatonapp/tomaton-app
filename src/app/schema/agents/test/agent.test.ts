/** The validator of `schema/agents/<n>.json`: one for each number the manifest counts, each read with the tomaton format's own check. */
import { describe, expect, it } from 'vitest';
import { bytesOf, changedApp, MANIFEST, refusalOf, validApp, valueOf, TAKER_TEXT } from '../../../../test/test_app.ts';
import { readTomatonFile } from '../../tomaton.ts';
import { checkAgentFiles, AGENT_FILE, agentFileOf, readAgents } from '../agent.ts';

const tomaton = valueOf(readTomatonFile(validApp()));
const agentFilesRefusalOf = ({ changes = {}, agentCount = MANIFEST.agentCount }: { readonly changes?: Parameters<typeof changedApp>[0]; readonly agentCount?: number }) =>
	refusalOf(checkAgentFiles({ files: changedApp(changes), manifest: { ...MANIFEST, agentCount } }));

describe('AGENT_FILE and agentFileOf', () => {
	it('are where an agent is, by its number from 0, with no 0 in front', () => {
		expect(agentFileOf(0)).toBe('schema/agents/0.json');
		expect(agentFileOf(12)).toBe('schema/agents/12.json');
		expect(['schema/agents/0.json', 'schema/agents/12.json'].every((file) => AGENT_FILE.test(file))).toBe(true);
		expect(['schema/agents/01.json', 'schema/agents/taker.json', 'schema/agents/-1.json'].some((file) => AGENT_FILE.test(file))).toBe(false);
	});
});

describe('checkAgentFiles', () => {
	it('takes one file for each agent the manifest counts', () => {
		expect(agentFilesRefusalOf({})).toBeUndefined();
	});

	it('takes an app with no agents', () => {
		expect(agentFilesRefusalOf({ changes: { 'schema/agents/0.json': undefined, 'schema/agents/1.json': undefined }, agentCount: 0 })).toBeUndefined();
	});

	it('refuses an app with fewer agent files than the manifest counts, naming the first missing', () => {
		expect(agentFilesRefusalOf({ agentCount: 3 })).toEqual({ file: 'schema/agents/2.json', reasons: [{ path: '', message: 'is missing: the manifest counts 3 agents, numbered 0 to 2' }] });
		expect(agentFilesRefusalOf({ changes: { 'schema/agents/0.json': undefined } })?.file).toBe('schema/agents/0.json');
	});

	it('refuses an agent file the manifest does not count', () => {
		expect(agentFilesRefusalOf({ agentCount: 1 })).toEqual({ file: 'schema/agents/1.json', reasons: [{ path: '', message: 'is not an agent of the app: the manifest counts 1 agent, numbered 0' }] });
		expect(agentFilesRefusalOf({ agentCount: 0 })?.reasons[0]?.message).toBe('is not an agent of the app: the manifest counts no agents');
	});
});

describe('readAgents', () => {
	it('reads each agent by its number', () => {
		expect(valueOf(readAgents({ files: validApp(), tomaton }))).toHaveLength(2);
	});

	it('reads the agents by their numbers, not as the paths sort', () => {
		// Each agent is marked by the count of questions `asked` it starts with.
		const marked = (number: number) => {
			const agent = JSON.parse(TAKER_TEXT);
			return bytesOf(JSON.stringify({ ...agent, mainFunction: { ...agent.mainFunction, initialContext: { ...agent.mainFunction.initialContext, asked: number } } }));
		};
		const files = changedApp(Object.fromEntries(Array.from({ length: 11 }, (_, number) => [agentFileOf(number), marked(number)])));
		expect(valueOf(readAgents({ files, tomaton })).map((agent) => agent.definition.mainFunction.initialContext.asked)).toEqual(Array.from({ length: 11 }, (_, number) => number));
	});

	it('passes on what readAgent refuses, as a failure of that agent file', () => {
		const refusal = refusalOf(readAgents({ files: changedApp({ 'schema/agents/1.json': bytesOf(TAKER_TEXT.replace('"start"', '"begin"')) }), tomaton }));
		expect(refusal?.file).toBe('schema/agents/1.json');
		expect(refusal?.reasons.length).toBeGreaterThan(0);
	});
});
