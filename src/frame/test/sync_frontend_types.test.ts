import { readFileSync } from 'node:fs';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { readMain } from '../../schema/sync/sync_tomatons.ts';
import { ENGLISH_APP_STRINGS, pickUp } from '../../test/test_app.ts';
import { syncFrontendTypesOf } from '../sync_frontend_types.ts';

it('writes, for Pick Up, the file `pick_up_messages.ts`, as every app was given it, to the character', () => {
	const main = Effect.runSync(readMain(pickUp().main));
	expect(syncFrontendTypesOf({ main, appStrings: ENGLISH_APP_STRINGS, appStringsFile: 'metadata/en/app-strings.json' })).toBe(readFileSync(new URL('pick_up_messages.ts', import.meta.url), 'utf8'));
});
