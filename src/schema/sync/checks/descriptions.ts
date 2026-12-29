/** The descriptions of types, which are for people and make no two types differ. */
import type { CelObjectSchema, CelValueSchema } from '@tomatonapp/tomaton';

/** Gives a type, or an object, without its descriptions and those of the types in it, so that two may be compared. A field that is named `description` stays. */
export const withoutDescriptions = ({ description, ...schema }: CelValueSchema | CelObjectSchema): object => {
	if ('items' in schema) {
		return { ...schema, items: withoutDescriptions(schema.items) };
	}
	if ('properties' in schema) {
		return { ...schema, properties: Object.fromEntries(Object.entries(schema.properties).map(([field, type]) => [field, withoutDescriptions(type)])) };
	}
	return schema;
};
