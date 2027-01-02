import { readFileSync } from 'node:fs';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { exampleApp as asyncExampleApp } from '../schema/async/test/making.ts';
import { bytesOf, exampleApp } from '../schema/sync/test/making.ts';
import { validateApp, validateAppSchema } from '../validate_app.ts';
import { jsonBytesOf, refusalOrNone } from './making.ts';

type Others = NonNullable<Parameters<typeof exampleApp>[0]>;
const refusalWith = (others: Others) => refusalOrNone(validateApp(exampleApp(others)));
const example = exampleApp();
const jsonOf = (file: string) => JSON.parse(new TextDecoder().decode(example.get(file)));

it('takes the example, and gives nothing', () => {
	expect(Effect.runSync(validateApp(example))).toBeUndefined();
});

it('has as its example that of the README', () => {
	const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
	const inReadme = [...readme.matchAll(/`([^`\n]+)`:\n\n```(json|markdown)\n(.*?)```/gs)].map(([, path = '', language, text = '']) => [path, language === 'json' ? JSON.parse(text) : text]);
	const files = [...example].flatMap(([path, bytes]) => {
		const text = new TextDecoder().decode(bytes);
		return path.endsWith('.json') ? [[path, JSON.parse(text)]] : path.endsWith('.md') ? [[path, text]] : [];
	});
	expect(Object.fromEntries(inReadme)).toEqual(Object.fromEntries(files));
});

describe('the steps, in order', () => {
	/** A mistake for each step, the first step's first, with the file it is told in. */
	const mistakes: ReadonlyArray<readonly [string, Uint8Array]> = [
		['README.md', bytesOf('')],
		['manifest.json', jsonBytesOf({ ...jsonOf('manifest.json'), type: 'async' })],
		['schema/init.json', bytesOf('{}')],
		['metadata/en/display-strings.json', bytesOf('{}')],
		['frontend/more.js', bytesOf('')],
	];

	it.each(mistakes.map(([file], index) => ({ file, index })))('tells $file before the mistakes of the steps after it', ({ file, index }) => {
		expect(refusalWith(Object.fromEntries(mistakes.slice(index)))?.file).toBe(file);
	});
});

describe('an async app', () => {
	/** Both checks of the async example with `others` in it, one after the other. */
	const refusalsWith = (others: Others) => [validateApp, validateAppSchema].map((validate) => refusalOrNone(validate(asyncExampleApp(others))));
	const jsonOfAsync = (file: string) => JSON.parse(new TextDecoder().decode(asyncExampleApp().get(file)));

	it('is taken when its every file is valid', () => {
		expect(refusalsWith({})).toEqual([undefined, undefined]);
	});

	it('is held to the checks of its type, and a sync one to those of its own', () => {
		const refusal = (path: string) => ({ file: 'schema/main.json', mistakes: expect.arrayContaining([expect.objectContaining({ path })]) });
		expect(refusalsWith({ 'schema/main.json': example.get('schema/main.json') })).toEqual([refusal('$defs.ActorAction'), refusal('$defs.ActorAction')]);
		const asyncMain = { 'schema/main.json': asyncExampleApp().get('schema/main.json') };
		expect(refusalWith(asyncMain)).toEqual(refusal('input.properties.actions'));
	});

	it.each(['manifest.json', 'schema/main.json', 'schema/init.json', 'schema/agents/0/agent.json'])('is refused for a key too many in %s, at that file', (file) => {
		const refusal = { file, mistakes: [{ path: 'more', message: 'Expected no excess property' }] };
		expect(refusalsWith({ [file]: jsonBytesOf({ ...jsonOfAsync(file), more: 1 }) })).toEqual([refusal, refusal]);
	});
});

it('holds the display strings to the `Config` of init.json', () => {
	const displayStrings = jsonOf('metadata/en/display-strings.json');
	expect(refusalWith({ 'metadata/en/display-strings.json': jsonBytesOf({ ...displayStrings, config: {} }) })).toEqual({
		file: 'metadata/en/display-strings.json',
		mistakes: [{ path: 'config.pile', message: 'is missing: each field of the Config of schema/init.json has its name here' }],
	});
});

describe('the number of agents', () => {
	const secondAgent: Others = {
		'schema/agents/1/agent.json': example.get('schema/agents/0/agent.json'),
		'schema/agents/1/init.json': example.get('schema/agents/0/init.json'),
		'schema/agents/1/initial-context.json': example.get('schema/agents/0/initial-context.json'),
		'schema/agents/1/default-config.json': example.get('schema/agents/0/default-config.json'),
	};
	const secondName: Others = { 'metadata/en/display-strings.json': jsonBytesOf({ ...jsonOf('metadata/en/display-strings.json'), agents: ['One', 'Another'], agentConfigs: [{}, {}] }) };
	const secondIcon: Others = { 'metadata/agent-icons/1.png': example.get('metadata/agent-icons/0.png') };
	const countOfTwo: Others = { 'manifest.json': jsonBytesOf({ ...jsonOf('manifest.json'), agentCount: 2 }) };

	it('is that of the manifest, which the folders, the names and the icons are held to', () => {
		expect(refusalWith({ ...countOfTwo, ...secondAgent, ...secondName, ...secondIcon })).toBeUndefined();
		expect(refusalWith({ ...countOfTwo, ...secondName, ...secondIcon })?.file).toBe('schema/agents/1/agent.json');
		expect(refusalWith({ ...countOfTwo, ...secondAgent, ...secondIcon })).toEqual({
			file: 'metadata/en/display-strings.json',
			mistakes: [{ path: 'agents', message: 'has 1 name, and the manifest counts 2 agents, each with its name in the order of their numbers' }, expect.objectContaining({ path: 'agentConfigs' })],
		});
		expect(refusalWith({ ...countOfTwo, ...secondAgent, ...secondName })?.file).toBe('metadata/agent-icons/1.png');
	});

	it('refuses an agent the manifest does not count, by its folder, its name or its icon', () => {
		expect(refusalWith({ ...secondAgent, ...secondName, ...secondIcon })?.file).toBe('schema/agents/1/agent.json');
		expect(refusalWith({ ...secondName, ...secondIcon })?.file).toBe('metadata/en/display-strings.json');
		expect(refusalWith(secondIcon)).toEqual({
			file: 'metadata/agent-icons/1.png',
			mistakes: [{ path: '', message: "is the icon of no agent of the app: the manifest counts 1 agent, and an icon is named by an agent's number" }],
		});
	});
});

describe('validateAppSchema', () => {
	const refusalOfSchema = (others: Others) => refusalOrNone(validateAppSchema(exampleApp(others)));

	it('takes an app with neither words, pictures nor a frontend, and gives nothing', () => {
		const files = new Map([...example].filter(([path]) => path === 'manifest.json' || path.startsWith('schema/')));
		expect(Effect.runSync(validateAppSchema(files))).toBeUndefined();
	});

	it('passes over whatever else is there', () => {
		expect(refusalOfSchema({ 'README.md': bytesOf(''), 'metadata/en/display-strings.json': bytesOf('{}'), 'frontend/more.js': bytesOf('') })).toBeUndefined();
	});

	it('refuses a mistake of the manifest, and then one of schema/', () => {
		const wrong = { 'manifest.json': bytesOf('{}'), 'schema/agents/0/agent.json': bytesOf('{}') };
		expect(refusalOfSchema(wrong)?.file).toBe('manifest.json');
		expect(refusalOfSchema({ ...wrong, 'manifest.json': example.get('manifest.json') })?.file).toBe('schema/agents/0/agent.json');
	});
});
