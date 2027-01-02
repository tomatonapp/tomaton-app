/** The names of what may be chosen for a session, in the display strings: of each field of a `Config`, and of each value of a choice. */
import { Schema } from 'effect';
import type { Mistake } from '../../app/failure.ts';
import type { ConfigField } from '../../schema/shared/config/config_fields.ts';
import { DisplayString } from './display_string.ts';

/** The form of the names of one `Config`. */
export const ConfigNames = Schema.Record(
	Schema.String,
	Schema.Struct({
		name: DisplayString.annotateKey({ description: 'What the field is called.' }),
		values: Schema.optionalKey(Schema.Record(Schema.String, DisplayString)).annotateKey({ description: 'What each value of the `enum` is called, by the value. A field that is no choice has none.' }),
	}),
);
export type ConfigNames = typeof ConfigNames.Type;

/** A mistake for each of `expected` that `names` lacks, and for each name it has too many. */
const mistakesInKeys = ({ path, names, expected, whatItNames }: {
	readonly path: string;
	readonly names: Readonly<Record<string, unknown>>;
	readonly expected: ReadonlyArray<string>;
	readonly whatItNames: string;
}): ReadonlyArray<Mistake> => [
	...expected.filter((key) => !Object.hasOwn(names, key)).map((key) => ({ path: `${path}.${key}`, message: `is missing: each ${whatItNames} has its name here` })),
	...Object.keys(names).filter((key) => !expected.includes(key)).map((key) => ({ path: `${path}.${key}`, message: `is the name of no ${whatItNames}` })),
];

/** What is wrong in the `values` of one field, which only a choice has. */
const mistakesInValues = ({ path, field, values }: { readonly path: string; readonly field: ConfigField; readonly values: Readonly<Record<string, string>> | undefined }): ReadonlyArray<Mistake> => {
	if (field.kind !== 'string') {
		return values === undefined ? [] : [{ path, message: 'is not taken here: the field is no choice, and has no values to name' }];
	}
	return values === undefined
		? [{ path, message: 'is missing: the field is a choice, and each of its values has its name here' }]
		: mistakesInKeys({ path, names: values, expected: field.values, whatItNames: 'value of the field\'s "enum"' });
};

/** Every difference between `names`, at `path` in the display strings, and the `fields` of the `Config` of `initFile`: a field or a value with no name, and a name of none. */
export const findConfigNameMistakes = ({ path, names, fields, initFile }: {
	readonly path: string;
	readonly names: ConfigNames;
	readonly fields: ReadonlyArray<ConfigField>;
	readonly initFile: string;
}): ReadonlyArray<Mistake> => [
	...mistakesInKeys({ path, names, expected: fields.map(({ name }) => name), whatItNames: `field of the Config of ${initFile}` }),
	...fields.flatMap((field) => {
		const named = Object.hasOwn(names, field.name) ? names[field.name] : undefined;
		return named === undefined ? [] : mistakesInValues({ path: `${path}.${field.name}.values`, field, values: named.values });
	}),
];
