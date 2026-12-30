import type { TomatonDefinition } from '@tomatonapp/tomaton';
import type { Effect } from 'effect';
import { ensureNoMistakes, type InvalidApp } from '../../../app/failure.ts';
import { findDifferences, type RequiredFields } from './required_fields.ts';

/** Refuses a definition whose extractors are not exactly the `requiredFields`, each with its type. */
export const checkExtractors = ({ file, requiredFields, definition: { extractors } }: {
	readonly file: string;
	readonly requiredFields: RequiredFields;
	readonly definition: TomatonDefinition;
}): Effect.Effect<void, InvalidApp> => {
	const declaredFields = Object.fromEntries(Object.entries(extractors).map(([name, { returns }]) => [name, returns]));
	const pathOfName = (name: string) => `extractors.${name}`;
	return ensureNoMistakes({ file, mistakes: findDifferences({ requiredFields, declaredFields, pathOfName, pathOfType: (name) => `${pathOfName(name)}.returns` }) });
};
