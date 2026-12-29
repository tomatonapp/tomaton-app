/** Makes the tomatons of an app, for whoever runs its sessions. */
import { implementationsOf, type InvalidTomaton, makeTomatonEffect, type Tomaton, type TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { completeDefinition } from './definition/definition.ts';
import { makeSyncFunctions, type RandomSource } from './functions/functions.ts';

/**
 * Gives the tomaton of the JSON `given` of a `main.json`, an `init.json` or an
 * `agent.json`, with `random` and `shuffle` drawing from `source`.
 *
 * The JSON is trusted: it must be of an app that was validated. One that is not
 * may fail here, or only while it runs.
 */
export const makeSyncTomaton = ({ given, source }: { readonly given: object; readonly source: RandomSource }): Effect.Effect<Tomaton, InvalidTomaton> =>
	makeTomatonEffect({ definition: completeDefinition(given) as TomatonDefinition, functions: implementationsOf(makeSyncFunctions(source)) });
