/** Where the files of an app's `schema/` are, as paths in the app's folder. */

/** The tomaton that holds the rules. Every other file is held to it. */
export const MAIN_FILE = 'schema/main.json';
/** The tomaton that prepares a session. It alone is given the config. */
export const INIT_FILE = 'schema/init.json';
/** The context a session starts from. */
export const INITIAL_CONTEXT_FILE = 'schema/initial-context.json';
/** What is chosen for a session until someone chooses. */
export const DEFAULT_CONFIG_FILE = 'schema/default-config.json';

/** The four files of the agent of that number. */
export const agentFilesOf = (number: number) => ({
	agent: `schema/agents/${number}/agent.json`,
	init: `schema/agents/${number}/init.json`,
	initialContext: `schema/agents/${number}/initial-context.json`,
	defaultConfig: `schema/agents/${number}/default-config.json`,
});
