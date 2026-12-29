/** The example of the README, a whole app of a pile of stones that actors take from, for the tests: as it is, or with something changed in it. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import type { InvalidApp } from '../../../app/failure.ts';
import type { Manifest } from '../../../manifest/manifest.ts';
import { readDefinition } from '../definition/definition.ts';
import { INIT_FILE, MAIN_FILE } from '../files/file_paths.ts';
import { FORM_WITH_EXTRACTORS, FORM_WITHOUT_EXTRACTORS } from '../definition/form.ts';

/** The JSON of the files of `schema/`. Of any type, since a test changes what it likes in it. */
export interface Files {
	readonly main: any;
	readonly init: any;
	readonly initialContext: any;
	readonly agent: any;
	readonly agentInitialContext: any;
}

export const AGENT_FILE = 'schema/agents/0/agent.json';
const FOLDER = new URL('example/', import.meta.url);

/** Where those files are in the example, and in an app. */
const PATHS: Readonly<Record<keyof Files, string>> = {
	main: MAIN_FILE,
	init: INIT_FILE,
	initialContext: 'schema/initial-context.json',
	agent: AGENT_FILE,
	agentInitialContext: 'schema/agents/0/initial-context.json',
};

const readExample = (path: string): any => JSON.parse(readFileSync(new URL(path, FOLDER), 'utf8'));

/** The example's manifest, with its one agent. */
export const EXAMPLE_MANIFEST: Manifest = readExample('manifest.json');

/** The files of the example's `schema/` after `change`, which may change them in place. */
export const exampleFiles = (change: (files: Files) => void = () => {}): Files => {
	const files: Files = {
		main: readExample(PATHS.main),
		init: readExample(PATHS.init),
		initialContext: readExample(PATHS.initialContext),
		agent: readExample(PATHS.agent),
		agentInitialContext: readExample(PATHS.agentInitialContext),
	};
	change(files);
	return files;
};

export { bytesOf } from '../../../test/bytes.ts';
export { as } from '../../../test/schema_json.ts';

/** Every file of a folder, by its path in it. */
export const readAppFiles = (folder: URL): ReadonlyMap<string, Uint8Array> =>
	new Map(readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath, entry.name))
		.map((file) => [relative(fileURLToPath(folder), file).split(sep).join('/'), new Uint8Array(readFileSync(file))]));

const EXAMPLE = readAppFiles(FOLDER);

/** The example as the files of an app, by their paths, with `others` beside them or in their place. One that is `undefined` is left out. */
export const exampleApp = (others: Readonly<Record<string, Uint8Array | undefined>> = {}): ReadonlyMap<string, Uint8Array> =>
	new Map(Object.entries({ ...Object.fromEntries(EXAMPLE), ...others }).flatMap(([path, bytes]) => (bytes === undefined ? [] : [[path, bytes]])));

/** The definitions of the example's files, for a check that is handed one: the tomaton must take each. */
export const exampleDefinitions = (change?: (files: Files) => void): { readonly main: TomatonDefinition; readonly init: TomatonDefinition; readonly agent: TomatonDefinition } => {
	const { main, init, agent } = exampleFiles(change);
	return {
		main: Effect.runSync(readDefinition({ file: MAIN_FILE, form: FORM_WITH_EXTRACTORS, given: main })),
		init: Effect.runSync(readDefinition({ file: INIT_FILE, form: FORM_WITHOUT_EXTRACTORS, given: init })),
		agent: Effect.runSync(readDefinition({ file: AGENT_FILE, form: FORM_WITH_EXTRACTORS, given: agent })),
	};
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
