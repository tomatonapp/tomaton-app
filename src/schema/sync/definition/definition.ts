/** Makes a file of a sync app a whole definition, and has the tomaton check it. */
import { type TomatonDefinition, validateTomatonEffect } from '@tomatonapp/tomaton';
import { Effect, type Schema } from 'effect';
import { readForm } from '../../../app/app_files.ts';
import { InvalidApp, type Mistake } from '../../../app/failure.ts';
import { SYNC_SIGNATURES } from '../functions/functions.ts';
import { checkDepth } from './depth.ts';

const FUNCTIONS_PATH = 'functions.';

/** Tells a mistake where the author can mend it. The functions are ours, so what is wrong with the name of one is wrong with the author's input of that name. */
const inAuthorsFile = ({ path, message }: Mistake): Mistake =>
	path.startsWith(FUNCTIONS_PATH) ? { path: `input.properties.${path.slice(FUNCTIONS_PATH.length)}`, message: 'is the name of a function' } : { path, message };

/** Gives a file's JSON with what its author does not write: the signatures of the functions, and no extractors where it has none. */
export const completeDefinition = (given: object) => ({ extractors: {}, ...given, functions: SYNC_SIGNATURES });

/** Gives the definition that the JSON of `file` holds, complete. Refuses JSON that is nested too deep or not of `form`, or that the tomaton does not take. */
export const readDefinition = Effect.fn(function* ({ file, form, given }: { readonly file: string; readonly form: Schema.Codec<object>; readonly given: unknown }): Effect.fn.Return<TomatonDefinition, InvalidApp> {
	yield* checkDepth({ file, given });
	const parts = yield* readForm({ file, form, given });
	return yield* validateTomatonEffect({ definition: completeDefinition(parts) }).pipe(
		Effect.mapError(({ mistakes: [first, ...others] }) => new InvalidApp({ file, mistakes: [inAuthorsFile(first), ...others.map(inAuthorsFile)] })),
	);
});
