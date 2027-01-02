import { Schema } from 'effect';
import { APP_LIMITS } from '../../app/limits.ts';

/** One of the display strings: a name that the site shows. */
export const DisplayString = Schema.String.check(Schema.isBetweenLength(1, APP_LIMITS.displayStrings.maxNameLength));
