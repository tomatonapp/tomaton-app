/** Writes the JSON of the files of `schema/` for the test apps: a test app gives its own types, states and expressions, and what is the same in every app is put in here. */

/** JSON of any type, since a test changes what it likes in it. */
export type Draft = any;

/** What a tomaton is written with. */
type Json = Readonly<Record<string, unknown>>;

/** An expression, with the names it uses. */
export const as = (expression: string, ...scope: ReadonlyArray<string>) => ({ expression, scope });

export const INT = { type: 'integer' } as const;
export const BOOL = { type: 'boolean' } as const;
export const STRING = { type: 'string' } as const;
export const listOf = (items: Json) => ({ type: 'array', items }) as const;
/** The type of an object of `$defs`. */
export const refTo = (name: string) => ({ $ref: `#/$defs/${name}` }) as const;
export const objectOf = (properties: Json) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false }) as const;

/** The types a file declares: its own of `$defs`, and its context. */
interface Declared {
	readonly $defs: Json;
	readonly context: Json;
}

interface Rules {
	readonly states: Json;
}

/** The type of what each extractor of `main.json` gives. */
const TYPES_OF_EXTRACTORS = {
	activeActors: listOf(INT),
	info: refTo('Info'),
	views: listOf(listOf(refTo('View'))),
	audienceViews: listOf(refTo('View')),
	revealedViews: listOf(refTo('View')),
	isOver: BOOL,
	result: listOf(INT),
};

type MainExpressions = Readonly<Record<keyof typeof TYPES_OF_EXTRACTORS, ReturnType<typeof as>>>;

/** The JSON of a `main.json`. */
export const mainOf = ({ $defs, context, states, extractors }: Declared & Rules & { readonly extractors: MainExpressions }): Draft => ({
	$defs,
	context,
	input: objectOf({ actors: listOf(INT), actorIndex: INT, action: refTo('Action') }),
	states,
	extractors: Object.fromEntries(Object.entries(TYPES_OF_EXTRACTORS).map(([name, returns]) => [name, { ...extractors[name as keyof MainExpressions], returns }])),
});

/** The fields of a `Config`, by name, each with its type. */
interface Choosable {
	readonly config: Json;
}

/** The JSON of an `init.json`. */
export const initOf = ({ $defs, config, context, states }: Declared & Rules & Choosable): Draft => ({
	$defs: { Config: objectOf(config), ...$defs },
	context,
	input: objectOf({ actors: listOf(INT), config: refTo('Config') }),
	states,
});

/** The JSON of an agent's `init.json`. */
export const agentInitOf = ({ $defs, config, context, states }: Declared & Rules & Choosable): Draft => ({
	$defs: { Config: objectOf(config), ...$defs },
	context,
	input: objectOf({ actors: listOf(INT), actorIndex: INT, config: refTo('Config') }),
	states,
});

/** What an agent with nothing to choose has beside its `agent.json`, whose context is `context`: an `init.json` that changes nothing, and no config. */
export const nothingToChoose = (context: Json) => ({
	init: agentInitOf({ $defs: {}, config: {}, context, states: { start: { assigns: [], next: as('to.final', 'to') } } }),
	defaultConfig: {},
	configNames: {},
});

/** The JSON of an `agent.json`, whose `action` is the expression of its one extractor. */
export const agentOf = ({ $defs, context, states, action }: Declared & Rules & { readonly action: ReturnType<typeof as> }): Draft => ({
	$defs,
	context,
	input: objectOf({ actors: listOf(INT), actorIndex: INT, info: refTo('Info') }),
	states,
	extractors: { action: { ...action, returns: refTo('Action') } },
});

/** The name of each field of a config, and of each value of a choice, as the display strings have them. */
type ConfigNames = Readonly<Record<string, { readonly name: string; readonly values?: Readonly<Record<string, string>> }>>;

/** What an app or an agent has to choose: what is chosen until someone does, and the names of its fields and their values. */
interface Chosen {
	readonly defaultConfig: Draft;
	readonly configNames: ConfigNames;
}

/** An agent of a test app. */
export interface TestAgent extends Chosen {
	readonly name: string;
	readonly agent: Draft;
	readonly init: Draft;
	readonly initialContext: Draft;
}

/** The JSON of the files of a test app's `schema/`, and the words it is shown with. */
export interface TestApp extends Chosen {
	readonly title: string;
	readonly main: Draft;
	readonly init: Draft;
	readonly initialContext: Draft;
	/** Each agent, by its number. */
	readonly agents: ReadonlyArray<TestAgent>;
}
