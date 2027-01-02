import { Schema } from 'effect';
import { expect, it } from 'vitest';
import { APP_LIMITS } from '../../../app/limits.ts';
import { DisplayString } from '../display_string.ts';

it('is a text of 1 character or more, up to the longest name', () => {
	const isDisplayString = Schema.is(DisplayString);
	const longest = 'x'.repeat(APP_LIMITS.displayStrings.maxNameLength);
	expect(['', 'x', longest, `${longest}x`, 1].map((value) => isDisplayString(value))).toEqual([false, true, true, false, false]);
});
