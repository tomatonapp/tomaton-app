/** What the tests of `schema/` share, whatever the app's type: an example, a whole app in a folder, as it is or with something changed in it. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import type { InvalidApp } from '../../../app/failure.ts';
import type { Manifest } from '../../../manifest/manifest.ts';
import { readDefinition } from '../definition/definition.ts';
import { FORM_WITH_EXTRACTORS, FORM_WITHOUT_EXTRACTORS } from '../definition/form.ts';
import { INIT_FILE, MAIN_FILE } from '../files/file_paths.ts';

/** The JSON of the files of `schema/`. Of any type, since a test changes what it likes in it. */
export interface Files {
	readonly main: any;
	readonly init: any;
	readonly initialContext: any;
	readonly defaultConfig: any;
	readonly agent: any;
	readonly agentInit: any;
	readonly agentInitialContext: any;
	readonly agentDefaultConfig: any;
}

export const AGENT_FILE = 'schema/agents/0/agent.json';
export const AGENT_INIT_FILE = 'schema/agents/0/init.json';

/** Where those files are in an example, and in an app. */
const PATHS: Readonly<Record<keyof Files, string>> = {
	main: MAIN_FILE,
	init: INIT_FILE,
	initialContext: 'schema/initial-context.json',
	defaultConfig: 'schema/default-config.json',
	agent: AGENT_FILE,
	agentInit: AGENT_INIT_FILE,
	agentInitialContext: 'schema/agents/0/initial-context.json',
	agentDefaultConfig: 'schema/agents/0/default-config.json',
};

/** Every file of a folder, by its path in it. */
export const readAppFiles = (folder: URL): ReadonlyMap<string, Uint8Array> =>
	new Map(readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath, entry.name))
		.map((file) => [relative(fileURLToPath(folder), file).split(sep).join('/'), new Uint8Array(readFileSync(file))]));

/** The example in `folder`, which has one agent. */
export const readExample = (folder: URL) => {
	const example = readAppFiles(folder);
	const readFile = (path: string): any => JSON.parse(readFileSync(new URL(path, folder), 'utf8'));

	/** The files of the example's `schema/` after `change`, which may change them in place. */
	const exampleFiles = (change: (files: Files) => void = () => {}): Files => {
		const files: Files = {
			main: readFile(PATHS.main),
			init: readFile(PATHS.init),
			initialContext: readFile(PATHS.initialContext),
			defaultConfig: readFile(PATHS.defaultConfig),
			agent: readFile(PATHS.agent),
			agentInit: readFile(PATHS.agentInit),
			agentInitialContext: readFile(PATHS.agentInitialContext),
			agentDefaultConfig: readFile(PATHS.agentDefaultConfig),
		};
		change(files);
		return files;
	};

	/** The example as the files of an app, by their paths, with `others` beside them or in their place. One that is `undefined` is left out. */
	const exampleApp = (others: Readonly<Record<string, Uint8Array | undefined>> = {}): ReadonlyMap<string, Uint8Array> =>
		new Map(Object.entries({ ...Object.fromEntries(example), ...others }).flatMap(([path, bytes]) => (bytes === undefined ? [] : [[path, bytes]])));

	/** The definitions of the example's files, for a check that is handed one: the tomaton must take each. */
	const exampleDefinitions = (change?: (files: Files) => void): { readonly main: TomatonDefinition; readonly init: TomatonDefinition; readonly agent: TomatonDefinition; readonly agentInit: TomatonDefinition } => {
		const { main, init, agent, agentInit } = exampleFiles(change);
		return {
			main: Effect.runSync(readDefinition({ file: MAIN_FILE, form: FORM_WITH_EXTRACTORS, given: main })),
			init: Effect.runSync(readDefinition({ file: INIT_FILE, form: FORM_WITHOUT_EXTRACTORS, given: init })),
			agent: Effect.runSync(readDefinition({ file: AGENT_FILE, form: FORM_WITH_EXTRACTORS, given: agent })),
			agentInit: Effect.runSync(readDefinition({ file: AGENT_INIT_FILE, form: FORM_WITHOUT_EXTRACTORS, given: agentInit })),
		};
	};

	return { manifest: readFile('manifest.json') as Manifest, exampleFiles, exampleApp, exampleDefinitions };
};

/** What a check refuses, as plain data. */
export const refusalOf = (check: Effect.Effect<unknown, InvalidApp>) => {
	const { file, mistakes } = Effect.runSync(Effect.flip(check));
	return { file, mistakes };
};

/** Adds a field at the end of an object's schema. */
export const addField = ({ object, name, type }: { readonly object: any; readonly name: string; readonly type: unknown }): void => {
	object.properties[name] = type;
	object.required.push(name);
};
