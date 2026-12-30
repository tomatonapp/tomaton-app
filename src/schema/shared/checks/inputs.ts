import type { TomatonDefinition } from '@tomatonapp/tomaton';
import type { Effect } from 'effect';
import { ensureNoMistakes, type InvalidApp } from '../../../app/failure.ts';
import { findDifferences, type RequiredFields } from './required_fields.ts';

/** Refuses an input that has not exactly the `requiredFields`, which whoever runs the session gives. Their order does not count, since no expression builds an input. */
export const checkInput = ({ file, requiredFields, definition: { input } }: { readonly file: string; readonly requiredFields: RequiredFields; readonly definition: TomatonDefinition }): Effect.Effect<void, InvalidApp> =>
	ensureNoMistakes({ file, mistakes: findDifferences({ requiredFields, declaredFields: input.properties, pathOfName: (name) => `input.properties.${name}` }) });
