import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect, JsonSchema, type Schema, SchemaRepresentation } from 'effect';
import { readForm } from '../../../app/app_files.ts';
import type { InvalidApp } from '../../../app/failure.ts';

/** The form that a definition declares its context to have. It is declared as a JSON Schema, which Effect reads. */
const formOfContext = ({ $defs, context }: TomatonDefinition) =>
	SchemaRepresentation.fromJsonSchemaDocument(JsonSchema.fromSchemaDraft2020_12({ ...context, $defs })) as Schema.Codec<unknown>;

/** Refuses a `file` whose JSON is no context of `definition`. */
export const checkInitialContext = ({ file, definition, given }: { readonly file: string; readonly definition: TomatonDefinition; readonly given: unknown }): Effect.Effect<void, InvalidApp> =>
	readForm({ file, form: formOfContext(definition), given }).pipe(Effect.asVoid);
