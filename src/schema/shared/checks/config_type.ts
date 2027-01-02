/** The check of `Config`, the object of `$defs` of every `init.json` that says what may be chosen for a session. */
import type { CelObjectSchema, CelValueSchema, TomatonDefinition } from '@tomatonapp/tomaton';
import type { Effect } from 'effect';
import { ensureNoMistakes, type InvalidApp, type Mistake } from '../../../app/failure.ts';
import { APP_LIMITS } from '../../../app/limits.ts';
import { configFieldOf } from '../config/config_fields.ts';

const PATH = '$defs.Config';
const FIELD_IN_WORDS = 'must be a boolean, an integer with a "minimum" and a "maximum", or a string with an "enum" and no "maxLength": those are what a form can show';

/** How a value of a choice is written. It is a name the rules read, and its words are in the display strings. */
const VALUE_PATTERN = /^[a-z0-9-]+$/u;

const countCharacters = (text: string): number => [...text].length;

const mistakesInValue = ({ path, value }: { readonly path: string; readonly value: string }): ReadonlyArray<Mistake> => {
	const { maxValueLength } = APP_LIMITS.config;
	const length = countCharacters(value);
	return [
		...(length > maxValueLength ? [{ path, message: `has ${length} characters, and may have at most ${maxValueLength}` }] : []),
		...(VALUE_PATTERN.test(value) ? [] : [{ path, message: 'must be a word of a-z, 0-9 and -' }]),
	];
};

const mistakesInValues = ({ path, values }: { readonly path: string; readonly values: ReadonlyArray<string> }): ReadonlyArray<Mistake> => {
	const { maxValues } = APP_LIMITS.config;
	return [
		...(values.length > maxValues ? [{ path, message: `has ${values.length} values, and may have at most ${maxValues}` }] : []),
		...values.flatMap((value, index) => mistakesInValue({ path: `${path}[${index}]`, value })),
	];
};

const mistakesInType = ({ name, type }: { readonly name: string; readonly type: CelValueSchema }): ReadonlyArray<Mistake> => {
	const path = `${PATH}.properties.${name}`;
	const field = configFieldOf({ name, type });
	if (field === undefined) {
		return [{ path, message: FIELD_IN_WORDS }];
	}
	return field.kind === 'string' ? mistakesInValues({ path: `${path}.enum`, values: field.values }) : [];
};

const mistakesInFieldName = (name: string): ReadonlyArray<Mistake> => {
	const { maxFieldNameLength } = APP_LIMITS.config;
	const length = countCharacters(name);
	return length > maxFieldNameLength ? [{ path: `${PATH}.properties.${name}`, message: `has a name of ${length} characters, and it may have at most ${maxFieldNameLength}` }] : [];
};

const mistakesInConfig = ({ properties }: CelObjectSchema): ReadonlyArray<Mistake> => {
	const { maxFields } = APP_LIMITS.config;
	const fields = Object.entries(properties);
	return [
		...(fields.length > maxFields ? [{ path: PATH, message: `has ${fields.length} fields, and may have at most ${maxFields}` }] : []),
		...fields.flatMap(([name, type]) => [...mistakesInFieldName(name), ...mistakesInType({ name, type })]),
	];
};

/** Refuses an `init.json`, the app's or an agent's, with a field in its `Config` that no form can show, with too many fields or values, or with a name or a value too long. */
export const checkConfigType = ({ file, definition: { $defs: { Config: config } } }: { readonly file: string; readonly definition: TomatonDefinition }): Effect.Effect<void, InvalidApp> =>
	ensureNoMistakes({ file, mistakes: config === undefined ? [{ path: PATH, message: 'is missing' }] : mistakesInConfig(config) });
