/**
 * Validates an agent of a sync app: a tomaton with a context of its own, which
 * is given an info and gives an action. It is held to `main.json` in the types
 * they share.
 */
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import type { InvalidApp } from '../../app/failure.ts';
import { readDefinition } from './definition/definition.ts';
import { AGENT_EXTRACTORS, checkExtractors } from './checks/extractors.ts';
import { agentFilesOf } from './files/file_paths.ts';
import { FORM_WITH_EXTRACTORS } from './definition/form.ts';
import { checkInitialContext } from './checks/initial_context.ts';
import { AGENT_INPUT, checkInput } from './checks/inputs.ts';
import { checkScopes } from './checks/scopes.ts';
import { checkSharedObjects } from './checks/shared_types.ts';

/** Refuses an agent when the JSON of one of its two files is wrong. `main` is the definition of `main.json`, and `number` says which agent it is, for the file a mistake is told in. */
export const validateSyncAgent: (given: {
	readonly agent: unknown;
	readonly initialContext: unknown;
	readonly main: TomatonDefinition;
	readonly number: number;
}) => Effect.Effect<void, InvalidApp> = Effect.fn(function* ({ agent, initialContext, main, number }) {
	const files = agentFilesOf(number);
	const file = files.agent;
	const definition = yield* readDefinition({ file, form: FORM_WITH_EXTRACTORS, given: agent });
	yield* checkInput({ file, requiredFields: AGENT_INPUT, definition });
	yield* checkExtractors({ file, requiredFields: AGENT_EXTRACTORS, definition });
	yield* checkSharedObjects({ file, definition, main });
	yield* checkScopes({ file, definition });
	yield* checkInitialContext({ file: files.initialContext, definition, given: initialContext });
});
