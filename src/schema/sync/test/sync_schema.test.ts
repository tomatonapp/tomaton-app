import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { validateSyncSchema } from '../sync_schema.ts';
import { jsonBytesOf } from '../../../test/making.ts';
import { addField, as, bytesOf, EXAMPLE_MANIFEST, exampleApp, exampleFiles, type Files, refusalOf } from './making.ts';

const BROKEN = bytesOf('{');
/** Validates the example with `others` in it, whose manifest counts `agentCount` agents. */
const validateWith = ({ others, agentCount = EXAMPLE_MANIFEST.agentCount }: { readonly others?: Parameters<typeof exampleApp>[0]; readonly agentCount?: number }) =>
	validateSyncSchema({ files: exampleApp(others), manifest: { ...EXAMPLE_MANIFEST, agentCount } });
const refusalWith = (others: Parameters<typeof exampleApp>[0]) => refusalOf(validateWith({ others }));
/** The example's agent again and again, until there are `count`. */
const agentsUpTo = (count: number) =>
	Object.fromEntries(Array.from({ length: count }, (_, number) => ['agent.json', 'init.json', 'initial-context.json', 'default-config.json'].map((name) => [`schema/agents/${number}/${name}`, exampleApp().get(`schema/agents/0/${name}`)] as const)).flat());
/** One file of the example after `change`, as bytes. */
const changed = ({ name, change }: { readonly name: keyof Files; readonly change: (file: any) => void }): Uint8Array =>
	bytesOf(JSON.stringify(exampleFiles(({ [name]: file }) => change(file))[name]));

/** The four files of `schema/` that are of no agent, as bytes. */
const tomatonFilesOf = ({ main, init, initialContext, defaultConfig }: Files) => ({
	'schema/main.json': jsonBytesOf(main),
	'schema/init.json': jsonBytesOf(init),
	'schema/initial-context.json': jsonBytesOf(initialContext),
	'schema/default-config.json': jsonBytesOf(defaultConfig),
});

it('takes the example and an app with more agents, and gives nothing', () => {
	expect(Effect.runSync(validateWith({}))).toBeUndefined();
	expect(Effect.runSync(validateWith({ others: agentsUpTo(11), agentCount: 11 }))).toBeUndefined();
});

it('takes an app with a description on a required input, on a type that an extractor returns, and on `Action` in main.json alone', () => {
	const files = exampleFiles(({ main }) => {
		main.input.properties.actorIndex.description = 'Who takes stones';
		main.extractors.result.returns.description = 'A score for each';
		main.$defs.Action.description = 'How many stones to take';
	});
	expect(Effect.runSync(validateWith({ others: tomatonFilesOf(files) }))).toBeUndefined();
});

describe('the checks of the tomatons, in order', () => {
	/** A mistake for each check, the first check's first, and where each is told. */
	const mistakes: ReadonlyArray<readonly [string, (files: Files) => void]> = [
		['main.json: functions', ({ main }) => {
			main.functions = {};
		}],
		['main.json: states.start.next', ({ main }) => {
			main.states.start.next = as('to.nowhere', 'to');
		}],
		['main.json: input.properties.more', ({ main }) => addField({ object: main.input, name: 'more', type: { type: 'integer' } })],
		['main.json: extractors.more', ({ main }) => {
			main.extractors.more = main.extractors.isOver;
		}],
		['main.json: extractors.isOver', ({ main }) => {
			Object.assign(main.extractors.isOver, as('random(0, 1) == 0', 'random'));
		}],
		['init.json: initialContext', ({ init }) => {
			init.initialContext = {};
		}],
		['init.json: states.start.next', ({ init }) => {
			init.states.start.next = as('to.nowhere', 'to');
		}],
		['init.json: input.properties.more', ({ init }) => addField({ object: init.input, name: 'more', type: { type: 'integer' } })],
		['init.json: $defs.Config.properties.name', ({ init }) => addField({ object: init.$defs.Config, name: 'name', type: { type: 'string' } })],
		['init.json: context', ({ init }) => addField({ object: init.context, name: 'more', type: { type: 'integer' } })],
		['init.json: states.start.next', ({ init }) => {
			init.states.start.next = as('random(0, 1) == 0 ? to.final : to.final', 'random', 'to');
		}],
		['initial-context.json: stones', ({ initialContext }) => {
			initialContext.stones = 'many';
		}],
		['default-config.json: pile', ({ defaultConfig }) => {
			defaultConfig.pile = 'huge';
		}],
	];

	it.each(mistakes.map(([path], index) => ({ path, index })))('tells $path before those of the checks after it', ({ path, index }) => {
		// The last first, so that of two changes of one place the earlier check's stands.
		const files = exampleFiles((given) => {
			for (const [, change] of mistakes.slice(index).reverse()) {
				change(given);
			}
		});
		const { file, mistakes: told } = refusalWith(tomatonFilesOf(files));
		expect(told.map((mistake) => `${file}: ${mistake.path}`)).toEqual([`schema/${path}`]);
	});
});

it('checks every agent, in the order of their numbers', () => {
	const broken = bytesOf('{}');
	const refusalOfEleven = (others: Parameters<typeof exampleApp>[0]) => refusalOf(validateWith({ others: { ...agentsUpTo(11), ...others }, agentCount: 11 }));
	expect(refusalOfEleven({ 'schema/agents/10/agent.json': broken }).file).toBe('schema/agents/10/agent.json');
	expect(refusalOfEleven({ 'schema/agents/10/agent.json': broken, 'schema/agents/2/agent.json': broken }).file).toBe('schema/agents/2/agent.json');
});

it('tells a file that has no place before one that cannot be read', () => {
	expect(refusalWith({ 'schema/more.json': BROKEN, 'schema/main.json': BROKEN }).file).toBe('schema/more.json');
});

it('tells main.json before init.json', () => {
	expect(refusalWith({ 'schema/main.json': BROKEN, 'schema/init.json': BROKEN }).file).toBe('schema/main.json');
});

it('tells a file that cannot be read before what is wrong in another', () => {
	expect(refusalWith({ 'schema/main.json': bytesOf('{}'), 'schema/agents/0/initial-context.json': BROKEN }).file).toBe('schema/agents/0/initial-context.json');
});

it('tells what is wrong in the tomatons before what is in an agent', () => {
	const agent = changed({ name: 'agent', change: (file) => {
		file.functions = {};
	} });
	expect(refusalWith({ 'schema/initial-context.json': bytesOf('{}'), 'schema/agents/0/agent.json': agent }).file).toBe('schema/initial-context.json');
	expect(refusalWith({ 'schema/agents/0/agent.json': agent })).toEqual({ file: 'schema/agents/0/agent.json', mistakes: [{ path: 'functions', message: 'Expected no excess property' }] });
});
