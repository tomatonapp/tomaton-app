/** What the specs of the files that hold a tomaton share, whatever the app's type: JSON Schemas, made of the tomaton's own and of what the checks hold a file to. */
import { type CelObjectSchema, type CelValueSchema, makeDefinitionSpec } from '@tomatonapp/tomaton';
import { APP_LIMITS } from '../app/limits.ts';
import type { RequiredFields } from '../schema/shared/checks/required_fields.ts';

export type JsonSchema = Readonly<Record<string, unknown>>;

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

/** The objects of `$defs`, with each of `requiredObjects` as it is, but for its description. */
const makeObjectsSpec = ({ $defs, requiredObjects }: { readonly $defs: JsonSchema; readonly requiredObjects: Readonly<Record<string, CelObjectSchema>> }): JsonSchema => {
	const names = Object.keys(requiredObjects);
	if (names.length === 0) {
		return $defs;
	}
	const properties = Object.fromEntries(Object.entries(requiredObjects).map(([name, { properties: fields, required }]) => [
		name,
		{ properties: { properties: makeExactSpec({ requiredFields: fields, specOf: (type) => ({ const: type }) }), required: { const: required } } },
	]));
	return { allOf: [$defs, { properties, required: names }] };
};

/** The type of a field of a `Config`: one of the three that a form can show. */
const CONFIG_FIELD_SPEC: JsonSchema = {
	oneOf: [
		{ properties: { type: { const: 'boolean' } }, required: ['type'] },
		{ properties: { type: { const: 'integer' } }, required: ['type', 'minimum', 'maximum'] },
		{
			properties: { type: { const: 'string' }, enum: { items: { pattern: '^[a-z0-9-]+$', maxLength: APP_LIMITS.config.maxValueLength }, maxItems: APP_LIMITS.config.maxValues } },
			required: ['type', 'enum'],
			not: { required: ['maxLength'] },
		},
	],
};

/** The objects of `$defs` of an `init.json`, with the `Config` that each has. */
const makeObjectsWithConfigSpec = ($defs: JsonSchema): JsonSchema => ({
	allOf: [$defs, { properties: { Config: { properties: { properties: { maxProperties: APP_LIMITS.config.maxFields, propertyNames: { maxLength: APP_LIMITS.config.maxFieldNameLength }, additionalProperties: CONFIG_FIELD_SPEC } } } }, required: ['Config'] }],
});

/** What a JSON Schema of one file cannot say, and the checks alone hold, of every file. */
export const FUNCTIONS_IN_WORDS = 'The functions `random(int, int)`, `shuffle(list)` and `sum(list of int)` are there for every app, and a file declares none. The `scope` of a `path`, a `next` or an extractor lists neither `random` nor `shuffle`.';
/** What `Config` is, in the `init.json` of an app and of an agent. */
export const CONFIG_IN_WORDS = '`Config`, an object of `$defs`, is what may be chosen for a session before it starts: each field is a boolean, an integer with a `minimum` and a `maximum`, or a string with an `enum` of short words, shown in a form in the order of `required`. It has no fields where there is nothing to choose. `default-config.json`, beside the file, fits it.';
/** The same, of the two files that share a context. */
export const CONTEXT_IN_WORDS = '`context` is the same in `schema/init.json` and `schema/main.json`, and so is every object of `$defs` that both have. `schema/initial-context.json` fits it.';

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

/** The JSON Schema of an `init.json`, out of which nobody reads anything. */
export const makeSpecWithoutExtractors = ({ title, inWords, requiredInput }: { readonly title: string; readonly inWords: ReadonlyArray<string>; readonly requiredInput: RequiredFields }): JsonSchema => {
	const spec = readDefinitionSpec();
	const { $defs, context, input, states } = spec.properties;
	return makeSpec({ title, inWords, properties: { $defs: makeObjectsWithConfigSpec($defs), context, input: makeInputSpec({ input, requiredFields: requiredInput }), states }, spec });
};

/** The JSON Schema of a `main.json` or an `agent.json`. */
export const makeSpecWithExtractors = ({ title, inWords, requiredInput, requiredExtractors, requiredObjects = {} }: {
	readonly title: string;
	readonly inWords: ReadonlyArray<string>;
	readonly requiredInput: RequiredFields;
	readonly requiredExtractors: RequiredFields;
	/** The objects of `$defs` whose fields are ours, by name. */
	readonly requiredObjects?: Readonly<Record<string, CelObjectSchema>>;
}): JsonSchema => {
	const spec = readDefinitionSpec();
	const { $defs, context, input, states, extractors } = spec.properties;
	const properties = {
		$defs: makeObjectsSpec({ $defs, requiredObjects }),
		context,
		input: makeInputSpec({ input, requiredFields: requiredInput }),
		states,
		extractors: makeExtractorsSpec({ extractors, requiredFields: requiredExtractors }),
	};
	return makeSpec({ title, inWords, properties, spec });
};
