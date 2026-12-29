/**
 * What a file of a sync app has in common with `main.json` is declared as
 * `main.json` declares it.
 *
 * Two declarations are compared as JSON, where the order of a list counts, and
 * so that of `required`, and the order of an object's keys does not. Their
 * descriptions are left out, since they say nothing to the tomaton.
 */
import type { CelObjectSchema, TomatonDefinition } from '@tomatonapp/tomaton';
import { type Effect, Equal } from 'effect';
import { ensureNoMistakes, type InvalidApp } from '../../../app/failure.ts';
import { INIT_FILE, MAIN_FILE } from '../files/file_paths.ts';
import { withoutDescriptions } from './descriptions.ts';

interface AgainstMain {
	readonly definition: TomatonDefinition;
	readonly main: TomatonDefinition;
}

/** Whether an object is declared as `main.json` declares it. */
const isDeclaredAsInMain = ({ declared, inMain }: { readonly declared: CelObjectSchema; readonly inMain: CelObjectSchema }): boolean =>
	Equal.equals(withoutDescriptions(declared), withoutDescriptions(inMain));

/** The place of each object of `$defs` that both have and declare in two ways. Every `$ref` leads to one, so whatever a shared type leads to is in both. */
const pathsOfDifferingObjects = ({ definition: { $defs }, main }: AgainstMain): ReadonlyArray<string> =>
	Object.entries($defs)
		.filter(([name, declared]) => {
			const inMain = main.$defs[name];
			return inMain !== undefined && !isDeclaredAsInMain({ declared, inMain });
		})
		.map(([name]) => `$defs.${name}`);

const ensureNoneDiffers = ({ file, paths }: { readonly file: string; readonly paths: ReadonlyArray<string> }): Effect.Effect<void, InvalidApp> =>
	ensureNoMistakes({ file, mistakes: paths.map((path) => ({ path, message: `is not what ${MAIN_FILE} has` })) });

/** Refuses a `file` with an object of `$defs` that is not what `main` has under that name. */
export const checkSharedObjects = ({ file, definition, main }: AgainstMain & { readonly file: string }): Effect.Effect<void, InvalidApp> =>
	ensureNoneDiffers({ file, paths: pathsOfDifferingObjects({ definition, main }) });

/** Refuses an `init.json` whose context, or an object of `$defs`, is not what `main` has, since one context goes through both. */
export const checkSharedContext = ({ init, main }: { readonly init: TomatonDefinition; readonly main: TomatonDefinition }): Effect.Effect<void, InvalidApp> =>
	ensureNoneDiffers({ file: INIT_FILE, paths: [...(isDeclaredAsInMain({ declared: init.context, inMain: main.context }) ? [] : ['context']), ...pathsOfDifferingObjects({ definition: init, main })] });
