/**
 * What a file of an app has in common with another is declared as the other
 * declares it: with `main.json`, or, for an agent's `init.json`, with its
 * `agent.json`.
 *
 * Two declarations are compared as JSON, where the order of a list counts, and
 * so that of `required`, and the order of an object's keys does not. Their
 * descriptions are left out, since they say nothing to the tomaton.
 */
import type { CelObjectSchema, TomatonDefinition } from '@tomatonapp/tomaton';
import { type Effect, Equal } from 'effect';
import { ensureNoMistakes, type InvalidApp } from '../../../app/failure.ts';
import { MAIN_FILE } from '../files/file_paths.ts';
import { withoutDescriptions } from './descriptions.ts';

/** A file of an app with the definition it holds. */
interface DefinitionInFile {
	readonly file: string;
	readonly definition: TomatonDefinition;
}

/** Whether two objects are declared alike. */
const areDeclaredAlike = ({ declared, other }: { readonly declared: CelObjectSchema; readonly other: CelObjectSchema }): boolean =>
	Equal.equals(withoutDescriptions(declared), withoutDescriptions(other));

/** The place of each object of `$defs` that both have and declare in two ways. Every `$ref` leads to one, so whatever a shared type leads to is in both. */
const pathsOfDifferingObjects = ({ definition, other }: { readonly definition: TomatonDefinition; readonly other: TomatonDefinition }): ReadonlyArray<string> =>
	Object.entries(definition.$defs)
		.filter(([name, declared]) => {
			const inOther = other.$defs[name];
			return inOther !== undefined && !areDeclaredAlike({ declared, other: inOther });
		})
		.map(([name]) => `$defs.${name}`);

/** Refuses a `file` for what it has at `paths`, which is not what `otherFile` has. */
const ensureNoneDiffers = ({ file, otherFile, paths }: { readonly file: string; readonly otherFile: string; readonly paths: ReadonlyArray<string> }): Effect.Effect<void, InvalidApp> =>
	ensureNoMistakes({ file, mistakes: paths.map((path) => ({ path, message: `is not what ${otherFile} has` })) });

/** Refuses a `file` with an object of `$defs` that is not what `main` has under that name. */
export const checkSharedObjects = ({ file, definition, main }: DefinitionInFile & { readonly main: TomatonDefinition }): Effect.Effect<void, InvalidApp> =>
	ensureNoneDiffers({ file, otherFile: MAIN_FILE, paths: pathsOfDifferingObjects({ definition, other: main }) });

/** Refuses an `init.json` whose context, or an object of `$defs`, is not what the file it prepares the context for has, since one context goes through both. */
export const checkSharedContext = ({ file, definition, heldTo }: DefinitionInFile & { readonly heldTo: DefinitionInFile }): Effect.Effect<void, InvalidApp> => {
	const isContextShared = areDeclaredAlike({ declared: definition.context, other: heldTo.definition.context });
	return ensureNoneDiffers({ file, otherFile: heldTo.file, paths: [...(isContextShared ? [] : ['context']), ...pathsOfDifferingObjects({ definition, other: heldTo.definition })] });
};
