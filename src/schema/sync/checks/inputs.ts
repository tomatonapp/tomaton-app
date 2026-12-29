import type { TomatonDefinition } from '@tomatonapp/tomaton';
import type { Effect } from 'effect';
import { ensureNoMistakes, type InvalidApp } from '../../../app/failure.ts';
import { ACTION, findDifferences, INFO, INT, LIST_OF_INT, type RequiredFields } from './required_fields.ts';

/** The input of `init.json`: `actors` is every actor's index, `[0, 1, ..., n - 1]`. */
export const INIT_INPUT: RequiredFields = { actors: LIST_OF_INT };
/** The input of `main.json`: `actorIndex` is that of the actor who acts. An extractor is given the same input, where -1 is nobody. */
export const MAIN_INPUT: RequiredFields = { actors: LIST_OF_INT, actorIndex: INT, action: ACTION };
/** The input of an agent: `actorIndex` is that of the actor it acts for. */
export const AGENT_INPUT: RequiredFields = { actors: LIST_OF_INT, actorIndex: INT, info: INFO };

/** Refuses an input that has not exactly the `requiredFields`, which whoever runs the session gives. Their order does not count, since no expression builds an input. */
export const checkInput = ({ file, requiredFields, definition: { input } }: { readonly file: string; readonly requiredFields: RequiredFields; readonly definition: TomatonDefinition }): Effect.Effect<void, InvalidApp> =>
	ensureNoMistakes({ file, mistakes: findDifferences({ requiredFields, declaredFields: input.properties, pathOfName: (name) => `input.properties.${name}` }) });
