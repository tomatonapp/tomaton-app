/**
 * Validates an agent of an async app: a tomaton with a context of its own,
 * which is given a view and gives an action. It is held to `main.json` in the
 * types they share.
 */
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import type { InvalidApp } from '../../app/failure.ts';
import { checkAgentInit } from '../shared/agent_init.ts';
import { checkDefaultConfig } from '../shared/checks/default_config.ts';
import { checkExtractors } from '../shared/checks/extractors.ts';
import { checkInitialContext } from '../shared/checks/initial_context.ts';
import { checkInput } from '../shared/checks/inputs.ts';
import { checkScopes } from '../shared/checks/scopes.ts';
import { checkSharedObjects } from '../shared/checks/shared_types.ts';
import { readDefinition } from '../shared/definition/definition.ts';
import { FORM_WITH_EXTRACTORS } from '../shared/definition/form.ts';
import { agentFilesOf } from '../shared/files/file_paths.ts';
import { AGENT_EXTRACTORS } from './checks/extractors.ts';
import { AGENT_INPUT } from './checks/inputs.ts';

/** Refuses an agent when the JSON of one of its four files is wrong. `main` is the definition of `main.json`, and `number` says which agent it is, for the file a mistake is told in. */
export const validateAsyncAgent: (given: {
	readonly agent: unknown;
	readonly init: unknown;
	readonly initialContext: unknown;
	readonly defaultConfig: unknown;
	readonly main: TomatonDefinition;
	readonly number: number;
}) => Effect.Effect<void, InvalidApp> = Effect.fn(function* ({ agent, init, initialContext, defaultConfig, main, number }) {
	const files = agentFilesOf(number);
	const file = files.agent;
	const definition = yield* readDefinition({ file, form: FORM_WITH_EXTRACTORS, given: agent });
	yield* checkInput({ file, requiredFields: AGENT_INPUT, definition });
	yield* checkExtractors({ file, requiredFields: AGENT_EXTRACTORS, definition });
	yield* checkSharedObjects({ file, definition, main });
	yield* checkScopes({ file, definition });
	yield* checkAgentInit({ given: init, agent: definition, number });
	yield* checkInitialContext({ file: files.initialContext, definition, given: initialContext });
	yield* checkDefaultConfig({ file: files.defaultConfig, init, given: defaultConfig });
});
