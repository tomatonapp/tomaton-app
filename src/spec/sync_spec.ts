/** The specs of the files of a sync app that hold a tomaton, for whoever writes one: JSON Schemas, made of the tomaton's own and of what the checks hold a file to. */
import { AGENT_EXTRACTORS, MAIN_EXTRACTORS } from '../schema/sync/checks/extractors.ts';
import { AGENT_INPUT, INIT_INPUT, MAIN_INPUT } from '../schema/sync/checks/inputs.ts';
import { CONFIG_IN_WORDS, CONTEXT_IN_WORDS, FUNCTIONS_IN_WORDS, type JsonSchema, makeSpecWithExtractors, makeSpecWithoutExtractors } from './tomaton_spec.ts';

const INIT_IN_WORDS = [
	'`schema/init.json` of a sync app: the tomaton that is run once, to prepare a session. `actors` is the index of every actor, `[0, 1, ..., n - 1]`, and `config` what was chosen for the session.',
	CONFIG_IN_WORDS,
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
	'Every object of `$defs` that `schema/main.json` has too is the same in both, so `Action` and `Info` are. `context` is the agent\'s own, and is kept from one info to the next. `init.json`, beside the file, prepares it out of `initial-context.json`.',
];

/** The JSON Schema of `schema/init.json`. */
export const makeSyncInitSpec = (): JsonSchema => makeSpecWithoutExtractors({ title: 'Sync app: init.json', inWords: INIT_IN_WORDS, requiredInput: INIT_INPUT });

/** The JSON Schema of `schema/main.json`. */
export const makeSyncMainSpec = (): JsonSchema =>
	makeSpecWithExtractors({ title: 'Sync app: main.json', inWords: MAIN_IN_WORDS, requiredInput: MAIN_INPUT, requiredExtractors: MAIN_EXTRACTORS });

/** The JSON Schema of an agent's `agent.json`. */
export const makeSyncAgentSpec = (): JsonSchema =>
	makeSpecWithExtractors({ title: 'Sync app: agent.json', inWords: AGENT_IN_WORDS, requiredInput: AGENT_INPUT, requiredExtractors: AGENT_EXTRACTORS });
