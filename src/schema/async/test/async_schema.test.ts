import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { validateAsyncSchema } from '../async_schema.ts';
import { addField, as, bytesOf, EXAMPLE_MANIFEST, exampleApp, exampleFiles, type Files, jsonBytesOf, refusalOf } from './making.ts';

const BROKEN = bytesOf('{');
type Others = Parameters<typeof exampleApp>[0];
/** Validates the example with `others` in it, whose manifest counts `agentCount` agents. */
const validateWith = ({ others, agentCount = EXAMPLE_MANIFEST.agentCount }: { readonly others?: Others; readonly agentCount?: number }) =>
	validateAsyncSchema({ files: exampleApp(others), manifest: { ...EXAMPLE_MANIFEST, agentCount } });

/** Every file of `schema/`, as bytes. */
const schemaFilesOf = ({ main, init, initialContext, defaultConfig, agent, agentInit, agentInitialContext, agentDefaultConfig }: Files) => ({
	'schema/main.json': jsonBytesOf(main),
	'schema/init.json': jsonBytesOf(init),
	'schema/initial-context.json': jsonBytesOf(initialContext),
	'schema/default-config.json': jsonBytesOf(defaultConfig),
	'schema/agents/0/agent.json': jsonBytesOf(agent),
	'schema/agents/0/init.json': jsonBytesOf(agentInit),
	'schema/agents/0/initial-context.json': jsonBytesOf(agentInitialContext),
	'schema/agents/0/default-config.json': jsonBytesOf(agentDefaultConfig),
});
const validateAfter = (change: (files: Files) => void) => validateWith({ others: schemaFilesOf(exampleFiles(change)) });

it('takes the example, and gives nothing', () => {
	expect(Effect.runSync(validateWith({}))).toBeUndefined();
});

it('refuses an app without `revealedView`', () => {
	expect(refusalOf(validateAfter(({ main }) => {
		delete main.extractors.revealedView;
	}))).toEqual({ file: 'schema/main.json', mistakes: [{ path: 'extractors.revealedView', message: 'is missing' }] });
});

describe('the checks, in order', () => {
	/** A mistake for each check, the first check's first, and where each is told. */
	const mistakes: ReadonlyArray<readonly [string, (files: Files) => void]> = [
		['main.json: functions', ({ main }) => {
			main.functions = {};
		}],
		['main.json: states.score.next', ({ main }) => {
			main.states.score.next = as('to.nowhere', 'to');
		}],
		['main.json: input.properties.more', ({ main }) => addField({ object: main.input, name: 'more', type: { type: 'integer' } })],
		['main.json: extractors.info', ({ main }) => {
			main.extractors.info = main.extractors.audienceView;
		}],
		['main.json: $defs.ActorAction', ({ main }) => addField({ object: main.$defs.ActorAction, name: 'more', type: { type: 'integer' } })],
		['main.json: extractors.isOver', ({ main }) => {
			Object.assign(main.extractors.isOver, as('random(0, 1) == 0', 'random'));
		}],
		['init.json: input.properties.more', ({ init }) => addField({ object: init.input, name: 'more', type: { type: 'integer' } })],
		['init.json: $defs.Config.properties.name', ({ init }) => addField({ object: init.$defs.Config, name: 'name', type: { type: 'string' } })],
		['init.json: context', ({ init }) => addField({ object: init.context, name: 'more', type: { type: 'integer' } })],
		['initial-context.json: lantern', ({ initialContext }) => {
			initialContext.lantern = 'far';
		}],
		['default-config.json: more', ({ defaultConfig }) => {
			defaultConfig.more = true;
		}],
		['agents/0/agent.json: input.properties.more', ({ agent }) => addField({ object: agent.input, name: 'more', type: { type: 'integer' } })],
		['agents/0/init.json: input.properties.more', ({ agentInit }) => addField({ object: agentInit.input, name: 'more', type: { type: 'integer' } })],
		['agents/0/initial-context.json: step', ({ agentInitialContext }) => {
			agentInitialContext.step = 'far';
		}],
		['agents/0/default-config.json: more', ({ agentDefaultConfig }) => {
			agentDefaultConfig.more = true;
		}],
	];

	it.each(mistakes.map(([path], index) => ({ path, index })))('tells $path before those of the checks after it', ({ path, index }) => {
		const { file, mistakes: told } = refusalOf(validateAfter((given) => {
			for (const [, change] of mistakes.slice(index)) {
				change(given);
			}
		}));
		expect(told.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/${path}`]);
	});
});

it('checks every agent the manifest counts', () => {
	expect(refusalOf(validateWith({ agentCount: 2 })).file).toBe('schema/agents/1/agent.json');
	const second = Object.fromEntries(['agent.json', 'init.json', 'initial-context.json', 'default-config.json'].map((name) => [`schema/agents/1/${name}`, bytesOf('{}')]));
	expect(refusalOf(validateWith({ others: second, agentCount: 2 })).file).toBe('schema/agents/1/agent.json');
});

it('tells a file that has no place before one that cannot be read, and that before what is wrong in another', () => {
	expect(refusalOf(validateWith({ others: { 'schema/tick.json': BROKEN, 'schema/main.json': BROKEN } })).file).toBe('schema/tick.json');
	expect(refusalOf(validateWith({ others: { 'schema/main.json': bytesOf('{}'), 'schema/agents/0/initial-context.json': BROKEN } })).file).toBe('schema/agents/0/initial-context.json');
});
