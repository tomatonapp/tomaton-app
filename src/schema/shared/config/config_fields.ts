/** The fields of a `Config`, the object of `$defs` of an `init.json` that says what may be chosen for a session. */
import type { CelValueSchema, TomatonDefinition } from '@tomatonapp/tomaton';

/** What is chosen in one field, and its limits: on or off, a whole number, or one of a few values. */
export type ConfigField =
	| { readonly name: string; readonly kind: 'boolean' }
	| { readonly name: string; readonly kind: 'integer'; readonly minimum: number; readonly maximum: number }
	| { readonly name: string; readonly kind: 'string'; readonly values: ReadonlyArray<string> };

/** Gives the field that `type` declares, and `undefined` for a type that is none of the three kinds a form can draw. */
export const configFieldOf = ({ name, type }: { readonly name: string; readonly type: CelValueSchema }): ConfigField | undefined => {
	if (!('type' in type)) {
		return undefined;
	}
	if (type.type === 'boolean') {
		return { name, kind: 'boolean' };
	}
	if (type.type === 'integer' && type.minimum !== undefined && type.maximum !== undefined) {
		return { name, kind: 'integer', minimum: type.minimum, maximum: type.maximum };
	}
	if (type.type === 'string' && type.enum !== undefined && type.maxLength === undefined) {
		return { name, kind: 'string', values: type.enum };
	}
	return undefined;
};

/** Gives the fields of the `Config` of `init`, in the order a form shows them. `init` is the JSON of an `init.json`, the app's or an agent's, of an app that was validated. */
export const configFieldsOf = (init: unknown): ReadonlyArray<ConfigField> => {
	const config = (init as Pick<TomatonDefinition, '$defs'>).$defs.Config;
	return (config?.required ?? []).flatMap((name) => {
		const type = config?.properties[name];
		const field = type === undefined ? undefined : configFieldOf({ name, type });
		return field === undefined ? [] : [field];
	});
};
