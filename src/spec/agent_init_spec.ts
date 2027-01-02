/** The spec of an agent's `init.json`, which is the same in an app of any type, for whoever writes one. */
import { AGENT_INIT_INPUT } from '../schema/shared/checks/inputs.ts';
import { CONFIG_IN_WORDS, FUNCTIONS_IN_WORDS, type JsonSchema, makeSpecWithoutExtractors } from './tomaton_spec.ts';

const AGENT_INIT_IN_WORDS = [
	'`init.json` of an agent, in `schema/agents/<n>/`: the tomaton that is run once, to prepare an actor of that agent before it is asked anything. `actors` is the index of every actor, `[0, 1, ..., n - 1]`, `actorIndex` that of the one it acts for, and `config` what was chosen for that one. It is not given the config of the app.',
	CONFIG_IN_WORDS,
	FUNCTIONS_IN_WORDS,
	'`context` is the same in the agent\'s `init.json` and `agent.json`, and so is every object of `$defs` that both have. `initial-context.json`, beside them, fits it.',
];

/** The JSON Schema of an agent's `init.json`. */
export const makeAgentInitSpec = (): JsonSchema => makeSpecWithoutExtractors({ title: "An agent's init.json", inWords: AGENT_INIT_IN_WORDS, requiredInput: AGENT_INIT_INPUT });
