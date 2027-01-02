import { Effect } from 'effect';
import { InvalidApp } from '../../../app/failure.ts';
import { configFieldsOf } from '../config/config_fields.ts';
import { validateConfig } from '../config/validate_config.ts';

/** Refuses a `file` whose JSON does not fit the `Config` of `init`, the JSON of the `init.json` beside it, which was checked. */
export const checkDefaultConfig = ({ file, init, given }: { readonly file: string; readonly init: unknown; readonly given: unknown }): Effect.Effect<void, InvalidApp> =>
	validateConfig({ fields: configFieldsOf(init), config: given }).pipe(
		Effect.asVoid,
		Effect.mapError(({ mistakes }) => new InvalidApp({ file, mistakes })),
	);
