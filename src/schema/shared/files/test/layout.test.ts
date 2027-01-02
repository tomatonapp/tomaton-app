import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { checkLayout } from '../layout.ts';
import { EXAMPLE_MANIFEST, exampleApp, refusalOf } from '../../../sync/test/making.ts';

const EMPTY = new Uint8Array();
type Others = NonNullable<Parameters<typeof exampleApp>[0]>;
const AGENT_FILE_NAMES = ['agent.json', 'init.json', 'initial-context.json', 'default-config.json'];
/** Each file of the agent in `folder` with `bytes`, which leave it out where they are `undefined`. */
const filesOfAgent = ({ folder, bytes }: { readonly folder: string; readonly bytes: Uint8Array | undefined }): Others => Object.fromEntries(AGENT_FILE_NAMES.map((name) => [`schema/agents/${folder}/${name}`, bytes]));
const agentFiles = (folder: string): Others => filesOfAgent({ folder, bytes: EMPTY });
const withoutAgent = (folder: string): Others => filesOfAgent({ folder, bytes: undefined });
const agentsUpTo = (count: number): Others => Object.assign({}, ...Array.from({ length: count }, (_, number) => agentFiles(String(number))));

/** Checks the example with `others` in it, whose manifest counts `agentCount` agents. */
const check = ({ others, agentCount = EXAMPLE_MANIFEST.agentCount }: { readonly others?: Others; readonly agentCount?: number }) => checkLayout({ files: exampleApp(others), agentCount });

const HOLDS = 'schema/ holds main.json, init.json, initial-context.json, default-config.json, and agents/<n>/ with agent.json, init.json, initial-context.json and default-config.json for';
const HOLDS_ONE_AGENT = `${HOLDS} the 1 agent the manifest counts, numbered 0`;
const HOLDS_FOUR_AGENTS = `${HOLDS} each of the 4 agents the manifest counts, numbered 0 to 3`;

it('takes the example and an app with more agents, and gives nothing', () => {
	expect(Effect.runSync(check({}))).toBeUndefined();
	expect(Effect.runSync(check({ others: agentsUpTo(11), agentCount: 11 }))).toBeUndefined();
});

it('passes over what is outside schema/', () => {
	expect(Effect.runSync(check({ others: { 'manifest.json': EMPTY, 'schema-src/build.ts': EMPTY } }))).toBeUndefined();
});

it.each([
	'schema/tomaton.json',
	'schema/agents/0.json',
	'schema/agents/0/notes.md',
	'schema/agents/0/more/agent.json',
	'schema/agents/01/agent.json',
	'schema/agents/first/agent.json',
	'schema/more/main.json',
])('refuses %s, which has no place', (file) => {
	expect(refusalOf(check({ others: { [file]: EMPTY } }))).toEqual({ file, mistakes: [{ path: '', message: `has no place in an app: ${HOLDS_ONE_AGENT}` }] });
});

it.each(['schema/main.json', 'schema/init.json', 'schema/initial-context.json', 'schema/default-config.json', ...Object.keys(agentFiles('0'))])('refuses an app without %s', (file) => {
	expect(refusalOf(check({ others: { [file]: undefined } }))).toEqual({ file, mistakes: [{ path: '', message: `is missing: ${HOLDS_ONE_AGENT}` }] });
});

it('tells main.json first when there is nothing', () => {
	expect(refusalOf(checkLayout({ files: new Map(), agentCount: 1 })).file).toBe('schema/main.json');
});

it('tells a file that has no place before one that is missing', () => {
	expect(refusalOf(check({ others: { 'schema/main.json': undefined, 'schema/more.json': EMPTY } })).file).toBe('schema/more.json');
});

describe('the agents the manifest counts', () => {
	it('refuses an app with no agent', () => {
		const others = withoutAgent('0');
		expect(refusalOf(check({ others }))).toEqual({ file: 'schema/agents/0/agent.json', mistakes: [{ path: '', message: `is missing: ${HOLDS_ONE_AGENT}` }] });
	});

	it.each(['4', '10', '99999999999999999999'])('refuses the folder of agent %s, beyond the four counted', (folder) => {
		expect(refusalOf(check({ others: { ...agentsUpTo(4), ...agentFiles(folder) }, agentCount: 4 }))).toEqual({
			file: `schema/agents/${folder}/agent.json`,
			mistakes: [{ path: '', message: `has no place in an app: ${HOLDS_FOUR_AGENTS}` }],
		});
	});

	it('refuses more agents counted than there are, at the first that is missing', () => {
		expect(refusalOf(check({ others: agentsUpTo(2), agentCount: 4 }))).toEqual({ file: 'schema/agents/2/agent.json', mistakes: [{ path: '', message: `is missing: ${HOLDS_FOUR_AGENTS}` }] });
	});

	it('refuses a number left out', () => {
		const others = { ...agentsUpTo(4), ...withoutAgent('1') };
		expect(refusalOf(check({ others, agentCount: 4 }))).toEqual({ file: 'schema/agents/1/agent.json', mistakes: [{ path: '', message: `is missing: ${HOLDS_FOUR_AGENTS}` }] });
	});

	it('refuses an agent without one of its files', () => {
		const others = { ...agentsUpTo(4), 'schema/agents/3/initial-context.json': undefined };
		expect(refusalOf(check({ others, agentCount: 4 }))).toEqual({ file: 'schema/agents/3/initial-context.json', mistakes: [{ path: '', message: `is missing: ${HOLDS_FOUR_AGENTS}` }] });
	});
});
