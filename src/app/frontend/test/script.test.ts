/** The validator of `frontend/script.js`: there, and small enough. */
import { describe, expect, it } from 'vitest';
import { changedApp, refusalOf } from '../../../test/test_app.ts';
import { checkScript, SCRIPT_FILE } from '../script.ts';
import { APP_LIMITS } from '../../../limits.ts';

describe('checkScript', () => {
	it(`takes a script of at most ${APP_LIMITS.script.maxBytes} bytes`, () => {
		expect(refusalOf(checkScript(changedApp({ [SCRIPT_FILE]: new Uint8Array(APP_LIMITS.script.maxBytes) })))).toBeUndefined();
	});

	it('refuses a larger one', () => {
		expect(refusalOf(checkScript(changedApp({ [SCRIPT_FILE]: new Uint8Array(APP_LIMITS.script.maxBytes + 1) })))).toEqual({
			file: SCRIPT_FILE,
			reasons: [{ path: '', message: `takes ${APP_LIMITS.script.maxBytes + 1} bytes, and may take at most 4 MB` }],
		});
	});

	it('refuses an app without one', () => {
		expect(refusalOf(checkScript(changedApp({ [SCRIPT_FILE]: undefined })))?.reasons).toEqual([{ path: '', message: 'is missing' }]);
	});
});
