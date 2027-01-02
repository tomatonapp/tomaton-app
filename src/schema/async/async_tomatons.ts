/**
 * What an async app needs of its two tomatons: `main.json`, which is run once
 * for each tick, and `init.json`, which prepares a session and is held to
 * `main.json`.
 *
 * Each check is made only when those before it found nothing wrong, and tells
 * every mistake it finds.
 */
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import type { InvalidApp } from '../../app/failure.ts';
import { checkConfigType } from '../shared/checks/config_type.ts';
import { checkExtractors } from '../shared/checks/extractors.ts';
import { checkInput } from '../shared/checks/inputs.ts';
import { checkScopes } from '../shared/checks/scopes.ts';
import { checkSharedContext } from '../shared/checks/shared_types.ts';
import { readDefinition } from '../shared/definition/definition.ts';
import { FORM_WITH_EXTRACTORS, FORM_WITHOUT_EXTRACTORS } from '../shared/definition/form.ts';
import { INIT_FILE, MAIN_FILE } from '../shared/files/file_paths.ts';
import { checkActorAction, checkHasActorAction } from './checks/actor_action.ts';
import { MAIN_EXTRACTORS } from './checks/extractors.ts';
import { INIT_INPUT, MAIN_INPUT } from './checks/inputs.ts';

/** Refuses a definition of `main.json` that has not the input, the extractors and the `ActorAction` of one, or lists in a scope what it may not. */
export const checkAsyncMain = Effect.fn(function* (main: TomatonDefinition): Effect.fn.Return<void, InvalidApp> {
	const file = MAIN_FILE;
	yield* checkInput({ file, requiredFields: MAIN_INPUT, definition: main });
	yield* checkExtractors({ file, requiredFields: MAIN_EXTRACTORS, definition: main });
	yield* checkActorAction(main);
	yield* checkScopes({ file, definition: main });
});

/** Gives the definition that the JSON of a `main.json` holds, and refuses one that is wrong. */
export const readAsyncMain = Effect.fn(function* (given: unknown): Effect.fn.Return<TomatonDefinition, InvalidApp> {
	yield* checkHasActorAction(given);
	const main = yield* readDefinition({ file: MAIN_FILE, form: FORM_WITH_EXTRACTORS, given });
	yield* checkAsyncMain(main);
	return main;
});

/** Refuses the JSON of an `init.json` that is wrong, or differs from `main` in what they share. */
export const checkAsyncInit = Effect.fn(function* ({ given, main }: { readonly given: unknown; readonly main: TomatonDefinition }): Effect.fn.Return<void, InvalidApp> {
	const file = INIT_FILE;
	const definition = yield* readDefinition({ file, form: FORM_WITHOUT_EXTRACTORS, given });
	yield* checkInput({ file, requiredFields: INIT_INPUT, definition });
	yield* checkConfigType({ file, definition });
	yield* checkSharedContext({ file, definition, heldTo: { file: MAIN_FILE, definition: main } });
	yield* checkScopes({ file, definition });
});
