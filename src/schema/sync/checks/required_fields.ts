/** The types that a sync app must give its inputs and what its extractors return. */
import type { CelValueSchema } from '@tomatonapp/tomaton';
import { Equal } from 'effect';
import type { Mistake } from '../../../app/failure.ts';
import { withoutDescriptions } from './descriptions.ts';

/** The type each input, or each extractor, must have, by name. */
export type RequiredFields = Readonly<Record<string, CelValueSchema>>;

const listOf = (items: CelValueSchema): CelValueSchema => ({ type: 'array', items });

export const BOOL: CelValueSchema = { type: 'boolean' };
export const INT: CelValueSchema = { type: 'integer' };
export const LIST_OF_INT = listOf(INT);
/** The three objects of `$defs` whose names are the same in every app. Their fields are the author's. */
export const ACTION: CelValueSchema = { $ref: '#/$defs/Action' };
export const INFO: CelValueSchema = { $ref: '#/$defs/Info' };
export const VIEW: CelValueSchema = { $ref: '#/$defs/View' };
export const LIST_OF_VIEW = listOf(VIEW);
export const LIST_OF_LIST_OF_VIEW = listOf(LIST_OF_VIEW);

/** A type as its author writes it, on one line. */
const typeInWords = (type: CelValueSchema): string => JSON.stringify(type, null, 1).replaceAll(/\n */g, ' ');

/** Every difference between the fields we require and those the author declared: one missing, one of another type, and one too many. None when they are the same but for their descriptions. `pathOfName` and `pathOfType` say where in the file each is told. */
export const findDifferences = ({ requiredFields, declaredFields, pathOfName, pathOfType = pathOfName }: {
	readonly requiredFields: RequiredFields;
	readonly declaredFields: Readonly<Record<string, CelValueSchema>>;
	readonly pathOfName: (name: string) => string;
	readonly pathOfType?: (name: string) => string;
}): ReadonlyArray<Mistake> => [
	...Object.entries(requiredFields).flatMap(([name, requiredType]) => {
		const declaredType = declaredFields[name];
		if (declaredType === undefined) {
			return [{ path: pathOfName(name), message: 'is missing' }];
		}
		return Equal.equals(withoutDescriptions(declaredType), requiredType) ? [] : [{ path: pathOfType(name), message: `must be ${typeInWords(requiredType)}` }];
	}),
	...Object.keys(declaredFields).filter((name) => !Object.hasOwn(requiredFields, name)).map((name) => ({ path: pathOfName(name), message: 'is not taken here' })),
];
