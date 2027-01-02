/** The specs of the files of an async app that hold a tomaton, for whoever writes one: JSON Schemas, made of the tomaton's own and of what the checks hold a file to. */
import { ACTOR_ACTION } from '../schema/async/checks/actor_action.ts';
import { AGENT_EXTRACTORS, MAIN_EXTRACTORS } from '../schema/async/checks/extractors.ts';
import { AGENT_INPUT, INIT_INPUT, MAIN_INPUT } from '../schema/async/checks/inputs.ts';
import { typeInWords } from '../schema/shared/checks/required_fields.ts';
import { CONFIG_IN_WORDS, CONTEXT_IN_WORDS, FUNCTIONS_IN_WORDS, type JsonSchema, makeSpecWithExtractors, makeSpecWithoutExtractors } from './tomaton_spec.ts';

const INIT_IN_WORDS = [
	'`schema/init.json` of an async app: the tomaton that is run once, to prepare a session. `actors` is the index of every actor, `[0, 1, ..., n - 1]`, `sessionMilliseconds` the length chosen for the session, its seconds times 1,000, and `config` what else was chosen for it.',
	CONFIG_IN_WORDS,
	FUNCTIONS_IN_WORDS,
	CONTEXT_IN_WORDS,
];

const MAIN_IN_WORDS = [
	'`schema/main.json` of an async app: the tomaton that is run once for each tick, every 30 ms, also when nobody sent an action. `actors` is the index of every actor, `[0, 1, ..., n - 1]`, and `actions` the actions of the tick: at most one of each actor, the last they sent since the tick before, in an order drawn for the tick, and none when nobody sent one.',
	`\`ActorAction\`, an object of \`$defs\`, is an action with who sent it, and is declared as \`${typeInWords(ACTOR_ACTION)}\`. \`Action\` is the author's own, and names no actor.`,
	'`elapsedMilliseconds` is how much of the session has passed at the tick: the tick\'s number, from 1, times 30. It is counted from the ticks, and read from no clock. `sessionMilliseconds` is the length chosen for the session, its seconds times 1,000. The last tick is the first at which `elapsedMilliseconds >= sessionMilliseconds`, up to 29 ms past it, and the session is over after it whatever `isOver` says.',
	FUNCTIONS_IN_WORDS,
	CONTEXT_IN_WORDS,
	'`views` gives one view for each actor, in actor order, and `audienceView` one for the audience: what each is shown now. `isOver` says whether the session is over before its time is up, and `result` gives a score for each actor, read once the session is over.',
	'`revealedView` gives the session now with everything in it, which nobody is given until the session is over. An app that hides nothing gives, as its revealed view, what `audienceView` gives.',
	'Every extractor is given the whole input of the tick it is read after. At the start, before the first tick, `actions` is empty and `elapsedMilliseconds` is 0.',
];

const AGENT_IN_WORDS = [
	'`agent.json` of an agent of an async app, in `schema/agents/<n>/`: the tomaton that is given a view and gives an action. `actors` is the index of every actor, `[0, 1, ..., n - 1]`, `actorIndex` that of the one it acts for, and `view` the one that actor was last shown. It is given nothing else of the session.',
	FUNCTIONS_IN_WORDS,
	'Every object of `$defs` that `schema/main.json` has too is the same in both, so `Action` and `View` are. `context` is the agent\'s own, and is kept from one view to the next. `init.json`, beside the file, prepares it out of `initial-context.json`.',
];

/** The JSON Schema of `schema/init.json`. */
export const makeAsyncInitSpec = (): JsonSchema => makeSpecWithoutExtractors({ title: 'Async app: init.json', inWords: INIT_IN_WORDS, requiredInput: INIT_INPUT });

/** The JSON Schema of `schema/main.json`. */
export const makeAsyncMainSpec = (): JsonSchema =>
	makeSpecWithExtractors({
		title: 'Async app: main.json',
		inWords: MAIN_IN_WORDS,
		requiredInput: MAIN_INPUT,
		requiredExtractors: MAIN_EXTRACTORS,
		requiredObjects: { ActorAction: ACTOR_ACTION },
	});

/** The JSON Schema of an agent's `agent.json`. */
export const makeAsyncAgentSpec = (): JsonSchema =>
	makeSpecWithExtractors({ title: 'Async app: agent.json', inWords: AGENT_IN_WORDS, requiredInput: AGENT_INPUT, requiredExtractors: AGENT_EXTRACTORS });
