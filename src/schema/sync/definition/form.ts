/**
 * The form of a file that holds a tomaton: the parts it has, and no other.
 *
 * What a part holds is any value here. The tomaton says what is wrong inside
 * one, so that no mistake is told twice.
 */
import { Schema } from 'effect';

const parts = { $defs: Schema.Unknown, context: Schema.Unknown, input: Schema.Unknown, states: Schema.Unknown };
/** The form of `init.json`, out of which nobody reads anything. */
export const FORM_WITHOUT_EXTRACTORS = Schema.Struct(parts);
/** The form of `main.json` and of an agent. */
export const FORM_WITH_EXTRACTORS = Schema.Struct({ ...parts, extractors: Schema.Unknown });
