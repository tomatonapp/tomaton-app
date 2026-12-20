/** The validator of `schema/tomaton.json`: the tomaton, read with the tomaton format's own check. */
import { describe, expect, it } from 'vitest';
import { bytesOf, changedApp, refusalOf, validApp, valueOf, PICK_UP_TEXT } from '../../../test/test_app.ts';
import { TOMATON_FILE, readTomatonFile } from '../tomaton.ts';

describe('readTomatonFile', () => {
	it('reads the tomaton', () => {
		expect(valueOf(readTomatonFile(validApp())).definition.actors).toEqual({ min: 2, max: 4 });
	});

	it('passes on what readTomaton refuses, as a failure of the tomaton file', () => {
		const refusal = refusalOf(readTomatonFile(changedApp({ [TOMATON_FILE]: bytesOf(PICK_UP_TEXT.replace('"schemaVersion": 1', '"schemaVersion": 2')) })));
		expect(refusal?.file).toBe(TOMATON_FILE);
		expect(refusal?.reasons[0]?.path).toBe('schemaVersion');
	});

	it('refuses a tomaton file that is not JSON, or is missing', () => {
		expect(refusalOf(readTomatonFile(changedApp({ [TOMATON_FILE]: bytesOf('{') })))?.reasons[0]?.message).toMatch(/^cannot be read as JSON/);
		expect(refusalOf(readTomatonFile(changedApp({ [TOMATON_FILE]: undefined })))).toEqual({ file: TOMATON_FILE, reasons: [{ path: '', message: 'is missing' }] });
	});
});
