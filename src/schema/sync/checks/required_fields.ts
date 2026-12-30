/** The types that a sync app alone gives an input or what an extractor returns, beside those of every app. */
import type { CelValueSchema } from '@tomatonapp/tomaton';
import { LIST_OF_VIEW, listOf } from '../../shared/checks/required_fields.ts';

/** The third object of `$defs` whose name is the same in every sync app. Its fields are the author's. */
export const INFO: CelValueSchema = { $ref: '#/$defs/Info' };
export const LIST_OF_LIST_OF_VIEW = listOf(LIST_OF_VIEW);
