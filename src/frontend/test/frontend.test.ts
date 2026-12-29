import { describe, expect, it } from 'vitest';
import { APP_LIMITS } from '../../app/limits.ts';
import { bytesOf } from '../../schema/sync/test/making.ts';
import { changedApp, type Changes, refusalOrNone } from '../../test/making.ts';
import { checkFrontend, SCRIPT_FILE } from '../frontend.ts';

const refusalWith = (changes: Changes) => refusalOrNone(checkFrontend(changedApp(changes)));

describe('checkFrontend', () => {
	it(`takes a script of at most ${APP_LIMITS.script.maxBytes} bytes`, () => {
		expect(refusalWith({ [SCRIPT_FILE]: new Uint8Array(APP_LIMITS.script.maxBytes) })).toBeUndefined();
	});

	it('refuses a larger one', () => {
		expect(refusalWith({ [SCRIPT_FILE]: new Uint8Array(APP_LIMITS.script.maxBytes + 1) })).toEqual({
			file: SCRIPT_FILE,
			mistakes: [{ path: '', message: `takes ${APP_LIMITS.script.maxBytes + 1} bytes, and may take at most 4 MB` }],
		});
	});

	it('refuses an app without one', () => {
		expect(refusalWith({ [SCRIPT_FILE]: undefined })).toEqual({ file: SCRIPT_FILE, mistakes: [{ path: '', message: 'is missing: every app has it' }] });
	});

	it('takes styles that are empty or left out', () => {
		expect(refusalWith({ 'frontend/styles.css': bytesOf('') })).toBeUndefined();
		expect(refusalWith({ 'frontend/styles.css': undefined })).toBeUndefined();
	});

	it.each(['frontend/assets/stage.png', 'frontend/script-js', 'frontend/script.js.map'])('refuses %s, which has no place, saying what may be there', (file) => {
		expect(refusalWith({ [file]: bytesOf('') })).toEqual({ file, mistakes: [{ path: '', message: 'has no place in an app: frontend/ holds script.js and styles.css' }] });
	});
});
