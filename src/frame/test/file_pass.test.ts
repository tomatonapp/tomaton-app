/** The file pass (`file_pass.ts`): made for one app with a key at a time, the same all day, written as one segment of a path; and taken for its own app alone, unchanged, written as it was made, with the key it was made with, until it ends; and neither made nor taken without a key. A pass for a frame whose sound is blocked says so, and is not turned into one with sound, nor one with sound into it. */
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FilePassKeyMissing, makeFilePass, readFilePass, readFilePassEndTime } from '../file_pass.ts';

const KEY = 'a key of the tests, as random as the real one';
const APP_ID = '2987481d-787d-4aa9-8bdd-0b743e244660';
const OTHER_APP_ID = 'f1c2b8e4-5a6d-4e7f-8a9b-0c1d2e3f4a5b';

/** 2027-01-15 at 10:00, in UTC. */
const NOW = Date.UTC(2027, 0, 15, 10);

/** The end of the next day of `NOW`: 2027-01-17 at 00:00, in UTC. */
const END_OF_NEXT_DAY = Date.UTC(2027, 0, 17);

/** The pass of `appId`, made at `now` with `key`, each `NOW`'s, `APP_ID`'s and `KEY` unless given, for a frame whose sound is blocked when `isSoundBlocked`. */
const passOf = ({ key = KEY, appId = APP_ID, now = NOW, isSoundBlocked = false }: { readonly key?: string; readonly appId?: string; readonly now?: number; readonly isSoundBlocked?: boolean } = {}) =>
	Effect.runPromise(makeFilePass({ key, appId, now, isSoundBlocked }));

/** When `pass` ends, as it is checked for `appId` at `now` with `key`, each `APP_ID`'s, `NOW`'s and `KEY` unless given. */
const endTimeOf = ({ pass, key = KEY, appId = APP_ID, now = NOW }: { readonly pass: string; readonly key?: string; readonly appId?: string; readonly now?: number }) =>
	Effect.runPromise(readFilePassEndTime({ key, appId, pass, now }));

describe('makeFilePass', () => {
	it('writes the time the pass ends, the end of the next day in UTC, and its signature in base64url, as one segment of a path', async () => {
		const pass = await passOf();
		expect(pass).toMatch(/^\d+\.[A-Za-z0-9_-]{43}$/u);
		expect(pass.split('.')[0]).toBe(String(END_OF_NEXT_DAY));
		expect(encodeURIComponent(pass)).toBe(pass);
	});

	it("makes the same pass all day, and another for another day, another app and another key", async () => {
		const pass = await passOf();
		expect(await passOf({ now: Date.UTC(2027, 0, 15) })).toBe(pass);
		expect(await passOf({ now: Date.UTC(2027, 0, 16) - 1 })).toBe(pass);
		const others = [await passOf({ now: Date.UTC(2027, 0, 16) }), await passOf({ appId: OTHER_APP_ID }), await passOf({ key: 'another key' })];
		expect(new Set([pass, ...others]).size).toBe(4);
	});

	it('makes no pass without a key, an empty one included', async () => {
		for (const key of [undefined, '']) {
			const failed = await Effect.runPromise(Effect.flip(makeFilePass({ key, appId: APP_ID, now: NOW })));
			expect(failed).toBeInstanceOf(FilePassKeyMissing);
		}
	});

	it('makes a pass with sound unless asked for one with its sound blocked', async () => {
		expect(await passOf({ isSoundBlocked: false })).toBe(await Effect.runPromise(makeFilePass({ key: KEY, appId: APP_ID, now: NOW })));
	});

	it('writes a pass for a frame whose sound is blocked with the word between the end time and its own signature, as one segment of a path, the same all day', async () => {
		const pass = await passOf();
		const blocked = await passOf({ isSoundBlocked: true });
		expect(blocked).toMatch(/^\d+\.sound-blocked\.[A-Za-z0-9_-]{43}$/u);
		expect(blocked.split('.')[0]).toBe(String(END_OF_NEXT_DAY));
		expect(blocked.split('.')[2]).not.toBe(pass.split('.')[1]);
		expect(encodeURIComponent(blocked)).toBe(blocked);
		expect(await passOf({ now: Date.UTC(2027, 0, 16) - 1, isSoundBlocked: true })).toBe(blocked);
	});
});

describe('readFilePass', () => {
	it('gives when a pass ends, and whether it is for a frame whose sound is blocked', async () => {
		const pass = await passOf();
		const blocked = await passOf({ isSoundBlocked: true });
		expect(await Effect.runPromise(readFilePass({ key: KEY, appId: APP_ID, pass, now: NOW }))).toEqual({ endTime: END_OF_NEXT_DAY, isSoundBlocked: false });
		expect(await Effect.runPromise(readFilePass({ key: KEY, appId: APP_ID, pass: blocked, now: NOW }))).toEqual({ endTime: END_OF_NEXT_DAY, isSoundBlocked: true });
	});

	it('takes no pass whose word was put in, taken out or changed, so that a frame cannot be loaded with the sound its pass did not give', async () => {
		const [endTime = '', signature = ''] = (await passOf()).split('.');
		const [, , blockedSignature = ''] = (await passOf({ isSoundBlocked: true })).split('.');
		const changed = [
			`${endTime}.sound-blocked.${signature}`,
			`${endTime}.${blockedSignature}`,
			`${endTime}.Sound-blocked.${blockedSignature}`,
			`${endTime}.sound-blocked.sound-blocked.${blockedSignature}`,
			`${endTime}.blocked.${blockedSignature}`,
			`${endTime}.${blockedSignature}.sound-blocked`,
			`sound-blocked.${endTime}.${blockedSignature}`,
		];
		for (const wrong of changed) {
			expect([wrong, await Effect.runPromise(readFilePass({ key: KEY, appId: APP_ID, pass: wrong, now: NOW }))]).toEqual([wrong, undefined]);
		}
	});

	it("takes no pass of another app, made with another key, or that has ended, of either kind", async () => {
		const blocked = await passOf({ isSoundBlocked: true });
		expect(await Effect.runPromise(readFilePass({ key: KEY, appId: OTHER_APP_ID, pass: blocked, now: NOW }))).toBeUndefined();
		expect(await Effect.runPromise(readFilePass({ key: 'another key', appId: APP_ID, pass: blocked, now: NOW }))).toBeUndefined();
		expect(await Effect.runPromise(readFilePass({ key: KEY, appId: APP_ID, pass: blocked, now: END_OF_NEXT_DAY }))).toBeUndefined();
	});
});

describe('readFilePassEndTime', () => {
	it('gives the time a pass ends, for its own app, until it ends', async () => {
		const pass = await passOf();
		expect(await endTimeOf({ pass })).toBe(END_OF_NEXT_DAY);
		expect(await endTimeOf({ pass, now: END_OF_NEXT_DAY - 1 })).toBe(END_OF_NEXT_DAY);
	});

	it('gives the time a pass for a frame whose sound is blocked ends too', async () => {
		expect(await endTimeOf({ pass: await passOf({ isSoundBlocked: true }) })).toBe(END_OF_NEXT_DAY);
	});

	it("takes no pass of another app, made with another key, or that has ended", async () => {
		const pass = await passOf();
		expect(await endTimeOf({ pass, appId: OTHER_APP_ID })).toBeUndefined();
		expect(await endTimeOf({ pass, key: 'another key' })).toBeUndefined();
		expect(await endTimeOf({ pass, now: END_OF_NEXT_DAY })).toBeUndefined();
		expect(await endTimeOf({ pass, now: END_OF_NEXT_DAY + 1 })).toBeUndefined();
	});

	it('takes no pass that was changed, nor one written otherwise than it was made, nor what is no pass', async () => {
		const pass = await passOf();
		const [endTime = '', signature = ''] = pass.split('.');
		const changed = [
			`${END_OF_NEXT_DAY + 1}.${signature}`,
			`${endTime}.${signature.startsWith('A') ? 'B' : 'A'}${signature.slice(1)}`,
			`${endTime}.${signature.slice(0, -1)}`,
			`0${endTime}.${signature}`,
			`+${endTime}.${signature}`,
			`${Number(endTime) / 1000}e3.${signature}`,
			`${endTime}.0.${signature}`,
			`${endTime}.${signature}=`,
			`${endTime}.${signature}.`,
			` ${pass}`,
			endTime,
			signature,
			'',
			'.',
			'Infinity.',
		];
		for (const wrong of changed) {
			expect([wrong, await endTimeOf({ pass: wrong })]).toEqual([wrong, undefined]);
		}
	});

	it('takes no pass without a key, an empty one included, whatever the pass', async () => {
		const pass = await passOf();
		for (const key of [undefined, '']) {
			for (const asked of [pass, 'not a pass']) {
				const failed = await Effect.runPromise(Effect.flip(readFilePassEndTime({ key, appId: APP_ID, pass: asked, now: NOW })));
				expect(failed).toBeInstanceOf(FilePassKeyMissing);
			}
		}
	});
});
