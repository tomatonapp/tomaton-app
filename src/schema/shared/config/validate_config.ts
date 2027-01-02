import { Array as Arr, Effect, Schema } from 'effect';
import { Mistake, mistakesFromIssue } from '../../../app/failure.ts';
import type { ConfigField } from './config_fields.ts';

/** What was chosen for a session, or for one agent actor of it: a value for each field of a `Config`. */
export type Config = Readonly<Record<string, boolean | number | string>>;

/** What was chosen does not fit its `Config`. The `path` of a mistake is the name of the field, and empty for the whole. */
export class InvalidConfig extends Schema.TaggedError<InvalidConfig>()('InvalidConfig', { mistakes: Schema.NonEmptyArray(Mistake) }) {}

const formOfField = (field: ConfigField): Schema.Codec<boolean | number | string> => {
	switch (field.kind) {
		case 'boolean':
			return Schema.Boolean;
		case 'integer': {
			const { minimum, maximum } = field;
			return Schema.Int.check(Schema.isBetween({ minimum, maximum }, { message: `must be a whole number from ${minimum} to ${maximum}` }));
		}
		case 'string':
			return Schema.Literals(field.values);
	}
};

/** The form of a config with exactly `fields`. An object without fields is a record of nothing, since a `Struct` of no fields takes any value. */
const formOfConfig = (fields: ReadonlyArray<ConfigField>): Schema.Codec<Config> =>
	fields.length === 0 ? Schema.Record(Schema.String, Schema.Never) : Schema.Struct(Object.fromEntries(fields.map((field) => [field.name, formOfField(field)])));

/** Gives `config` with the type it was found to have, and refuses one with a field missing, one too many, or a value its field does not take. `fields` are those of the `Config`, as `configFieldsOf` gives them. */
export const validateConfig = ({ fields, config }: { readonly fields: ReadonlyArray<ConfigField>; readonly config: unknown }): Effect.Effect<Config, InvalidConfig> =>
	Schema.decodeUnknownEffect(formOfConfig(fields), { onExcessProperty: 'error', errors: 'all' })(config).pipe(
		Effect.as(config as Config),
		Effect.catchTag('SchemaError', ({ issue }) => {
			const mistakes = mistakesFromIssue(issue);
			return Arr.isReadonlyArrayNonEmpty(mistakes) ? Effect.fail(new InvalidConfig({ mistakes })) : Effect.die(issue);
		}),
	);
