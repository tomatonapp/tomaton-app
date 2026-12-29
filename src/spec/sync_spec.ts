/** The specs of the files of a sync app that hold a tomaton, for whoever writes one: JSON Schemas, made of the tomaton's own and of what the checks hold a file to. */
import { type CelValueSchema, makeDefinitionSpec } from '@tomatonapp/tomaton';
import { AGENT_EXTRACTORS, MAIN_EXTRACTORS } from '../schema/sync/checks/extractors.ts';
import type { RequiredFields } from '../schema/sync/checks/required_fields.ts';
import { AGENT_INPUT, INIT_INPUT, MAIN_INPUT } from '../schema/sync/checks/inputs.ts';

type JsonSchema = Readonly<Record<string, unknown>>;

/** The parts of the tomaton's own spec that these are made of. */
interface DefinitionSpec {
	readonly description: string;
	readonly properties: Readonly<Record<'$defs' | 'context' | 'input' | 'functions' | 'states' | 'extractors', JsonSchema>>;
	readonly $defs: JsonSchema;
}

/** The JSON Schema of an object with each required field under its name, none left out and no other. */
const makeExactSpec = ({ requiredFields, specOf }: { readonly requiredFields: RequiredFields; readonly specOf: (type: CelValueSchema) => JsonSchema }): JsonSchema => ({
	type: 'object',
	properties: Object.fromEntries(Object.entries(requiredFields).map(([name, type]) => [name, specOf(type)])),
	required: Object.keys(requiredFields),
	additionalProperties: false,
});

const makeInputSpec = ({ input, requiredFields }: { readonly input: JsonSchema; readonly requiredFields: RequiredFields }): JsonSchema =>
	({ allOf: [input, { properties: { properties: makeExactSpec({ requiredFields, specOf: (type) => ({ const: type }) }) } }] });

const makeExtractorsSpec = ({ extractors, requiredFields }: { readonly extractors: JsonSchema; readonly requiredFields: RequiredFields }): JsonSchema =>
	({ allOf: [extractors, makeExactSpec({ requiredFields, specOf: (type) => ({ properties: { returns: { const: type } } }) })] });

/** What a JSON Schema of one file cannot say, and the checks alone hold: of every file, and of the two that share a context. */
const FUNCTIONS_IN_WORDS = 'The functions `random(int, int)`, `shuffle(list)` and `sum(list of int)` are there for every app, and a file declares none. The `scope` of a `path`, a `next` or an extractor lists neither `random` nor `shuffle`.';
const CONTEXT_IN_WORDS = '`context` is the same in `schema/init.json` and `schema/main.json`, and so is every object of `$defs` that both have. `schema/initial-context.json` fits it.';

const INIT_IN_WORDS = [
	'`schema/init.json` of a sync app: the tomaton that is run once, to prepare a session. `actors` is the index of every actor, `[0, 1, ..., n - 1]`.',
	FUNCTIONS_IN_WORDS,
	CONTEXT_IN_WORDS,
];

const MAIN_IN_WORDS = [
	'`schema/main.json` of a sync app: the tomaton that is run for each action. `actors` is the index of every actor, `[0, 1, ..., n - 1]`, `actorIndex` that of the one who acts, and `action` what it sends.',
	FUNCTIONS_IN_WORDS,
	CONTEXT_IN_WORDS,
	'`views` gives a list for each actor, in actor order, of the views the last call showed them, and `audienceViews` those it showed the audience. No list has more than 20.',
	'`revealedViews` gives the views of the last call with everything in them, which nobody is given until the session is over, at most 20 too. An app that does not want them gives `[]` each time, at the start too, which is what says that it has none.',
	'Every extractor is given the whole input. `views`, `audienceViews` and `revealedViews` are given that of the last call, and at the start -1 and an empty action. `info` is given the `actorIndex` whose info it is and an empty action, and the others -1 and an empty action. -1 is nobody, and an empty action has the first value of each type: 0, `false`, `""`, an empty list.',
];

const AGENT_IN_WORDS = [
	'`agent.json` of an agent of a sync app, in `schema/agents/<n>/`: the tomaton that is given an info and gives an action. `actors` is the index of every actor, `[0, 1, ..., n - 1]`, `actorIndex` that of the one it acts for, and `info` what that one chooses from.',
	FUNCTIONS_IN_WORDS,
	'Every object of `$defs` that `schema/main.json` has too is the same in both, so `Action` and `Info` are. `context` is the agent\'s own, and is kept from one info to the next. `initial-context.json`, beside the file, fits it.',
];

const makeSpec = ({ title, inWords, properties, spec: { description, $defs: { FunctionSignature: _, FunctionValueSchema: __, ...$defs } } }: {
	readonly title: string;
	readonly inWords: ReadonlyArray<string>;
	readonly properties: JsonSchema;
	readonly spec: DefinitionSpec;
}): JsonSchema => ({
	$schema: 'https://json-schema.org/draft/2020-12/schema',
	title,
	description: [...inWords, '', 'What holds for every tomaton:', description].join('\n'),
	type: 'object',
	properties,
	required: Object.keys(properties),
	additionalProperties: false,
	$defs,
});

const readDefinitionSpec = (): DefinitionSpec => makeDefinitionSpec() as unknown as DefinitionSpec;

/** The JSON Schema of `schema/init.json`. */
export const makeSyncInitSpec = (): JsonSchema => {
	const spec = readDefinitionSpec();
	const { $defs, context, input, states } = spec.properties;
	return makeSpec({ title: 'Sync app: init.json', inWords: INIT_IN_WORDS, properties: { $defs, context, input: makeInputSpec({ input, requiredFields: INIT_INPUT }), states }, spec });
};

const makeSpecWithExtractors = ({ title, inWords, requiredInput, requiredExtractors }: {
	readonly title: string;
	readonly inWords: ReadonlyArray<string>;
	readonly requiredInput: RequiredFields;
	readonly requiredExtractors: RequiredFields;
}): JsonSchema => {
	const spec = readDefinitionSpec();
	const { $defs, context, input, states, extractors } = spec.properties;
	const properties = { $defs, context, input: makeInputSpec({ input, requiredFields: requiredInput }), states, extractors: makeExtractorsSpec({ extractors, requiredFields: requiredExtractors }) };
	return makeSpec({ title, inWords, properties, spec });
};

/** The JSON Schema of `schema/main.json`. */
export const makeSyncMainSpec = (): JsonSchema =>
	makeSpecWithExtractors({ title: 'Sync app: main.json', inWords: MAIN_IN_WORDS, requiredInput: MAIN_INPUT, requiredExtractors: MAIN_EXTRACTORS });

/** The JSON Schema of an agent's `agent.json`. */
export const makeSyncAgentSpec = (): JsonSchema =>
	makeSpecWithExtractors({ title: 'Sync app: agent.json', inWords: AGENT_IN_WORDS, requiredInput: AGENT_INPUT, requiredExtractors: AGENT_EXTRACTORS });
