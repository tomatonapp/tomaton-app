import type { TomatonDefinition } from '@tomatonapp/tomaton';
import type { Effect } from 'effect';
import { ensureNoMistakes, type InvalidApp } from '../../../app/failure.ts';
import { CONFIG, findDifferences, INT, LIST_OF_INT, type RequiredFields } from './required_fields.ts';

/** The input of an agent's `init.json`, in an app of any type: `actorIndex` is that of the actor the agent acts for, and `config` what was chosen for that actor. */
export const AGENT_INIT_INPUT: RequiredFields = { actors: LIST_OF_INT, actorIndex: INT, config: CONFIG };

/** Refuses an input that has not exactly the `requiredFields`, which whoever runs the session gives. Their order does not count, since no expression builds an input. */
export const checkInput = ({ file, requiredFields, definition: { input } }: { readonly file: string; readonly requiredFields: RequiredFields; readonly definition: TomatonDefinition }): Effect.Effect<void, InvalidApp> =>
	ensureNoMistakes({ file, mistakes: findDifferences({ requiredFields, declaredFields: input.properties, pathOfName: (name) => `input.properties.${name}` }) });
