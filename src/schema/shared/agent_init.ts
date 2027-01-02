/** What an app of any type needs of an agent's `init.json`, which prepares an actor of that agent and is held to its `agent.json`. */
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import type { InvalidApp } from '../../app/failure.ts';
import { checkConfigType } from './checks/config_type.ts';
import { AGENT_INIT_INPUT, checkInput } from './checks/inputs.ts';
import { checkScopes } from './checks/scopes.ts';
import { checkSharedContext } from './checks/shared_types.ts';
import { readDefinition } from './definition/definition.ts';
import { FORM_WITHOUT_EXTRACTORS } from './definition/form.ts';
import { agentFilesOf } from './files/file_paths.ts';

/** Refuses the JSON of an agent's `init.json` that is wrong, or differs from `agent`, the definition of its `agent.json`, in what they share. */
export const checkAgentInit = Effect.fn(function* ({ given, agent, number }: { readonly given: unknown; readonly agent: TomatonDefinition; readonly number: number }): Effect.fn.Return<void, InvalidApp> {
	const files = agentFilesOf(number);
	const file = files.init;
	const definition = yield* readDefinition({ file, form: FORM_WITHOUT_EXTRACTORS, given });
	yield* checkInput({ file, requiredFields: AGENT_INIT_INPUT, definition });
	yield* checkConfigType({ file, definition });
	yield* checkSharedContext({ file, definition, heldTo: { file: files.agent, definition: agent } });
	yield* checkScopes({ file, definition });
});
