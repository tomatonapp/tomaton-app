import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { bytesInWords, checkFileSize, filesMatching, readForm, readJson, readJsonOfForm, readText, requireBytes } from '../app_files.ts';
import { bytesOf, refusalOf } from '../../schema/sync/test/making.ts';

const file = 'schema/main.json';
const MB = 1024 * 1024;
const filesOf = (bytes: Uint8Array) => ({ files: new Map([[file, bytes]]), file });
const NO_FILE = { files: new Map(), file };
const refusalFor = (message: unknown) => ({ file, mistakes: [{ path: '', message }] });
/** JSON of so many bytes. */
const jsonOfSize = (bytes: number): Uint8Array => bytesOf('1'.padEnd(bytes));

it('gives the paths a pattern matches, in order', () => {
	const files = new Map(['b.md', 'a.md', 'a.json'].map((path) => [path, bytesOf('')]));
	expect(filesMatching({ files, place: /\.md$/ })).toEqual(['a.md', 'b.md']);
});

it('says a limit in megabytes or kilobytes when it is a whole number of them, and in bytes otherwise', () => {
	expect([4 * MB, 64 * 1024, 1000].map(bytesInWords)).toEqual(['4 MB', '64 KB', '1000 bytes']);
});

it('gives the bytes of a file, and refuses one that is not there', () => {
	expect(Effect.runSync(requireBytes(filesOf(bytesOf('é'))))).toEqual(bytesOf('é'));
	expect(refusalOf(requireBytes(NO_FILE))).toEqual(refusalFor('is missing'));
});

it('refuses a file that is larger than it may be, or not there', () => {
	expect(Effect.runSync(checkFileSize({ ...filesOf(bytesOf('é')), maxBytes: 2 }))).toBeUndefined();
	expect(refusalOf(checkFileSize({ ...filesOf(bytesOf('é')), maxBytes: 1 }))).toEqual(refusalFor('takes 2 bytes, and may take at most 1 bytes'));
	expect(refusalOf(checkFileSize({ ...NO_FILE, maxBytes: 1 }))).toEqual(refusalFor('is missing'));
});

it('gives text in UTF-8, without the byte order mark it may start with, and refuses other bytes', () => {
	expect(Effect.runSync(readText(filesOf(bytesOf('é'))))).toBe('é');
	expect(Effect.runSync(readText(filesOf(new Uint8Array([0xef, 0xbb, 0xbf, 0x68, 0x69]))))).toBe('hi');
	expect(refusalOf(readText(filesOf(new Uint8Array([0x68, 0xe9]))))).toEqual(refusalFor('is not text in UTF-8'));
});

describe('readJson', () => {
	it('gives the JSON of a file, of up to 1 MB', () => {
		expect(Effect.runSync(readJson(filesOf(bytesOf('{ "text": "é" }'))))).toEqual({ text: 'é' });
		expect(Effect.runSync(readJson(filesOf(jsonOfSize(MB))))).toBe(1);
	});

	it('refuses a file that is not there', () => {
		expect(refusalOf(readJson(NO_FILE))).toEqual(refusalFor('is missing'));
	});

	it.each([
		['is over 1 MB', jsonOfSize(MB + 1), 'takes 1048577 bytes, and may take at most 1 MB'],
		['is not in UTF-8', new Uint8Array([0x22, 0xff, 0x22]), 'is not text in UTF-8'],
		['is no JSON', bytesOf('{'), expect.stringMatching(/^cannot be read as JSON \(.+\)$/)],
	])('refuses one that %s', (_, bytes, message) => {
		expect(refusalOf(readJson(filesOf(bytes)))).toEqual(refusalFor(message));
	});
});

it('gives JSON that is of a form, and refuses other JSON with everything that is wrong, each at its place', () => {
	const form = Schema.Struct({ left: Schema.Int, right: Schema.Int });
	expect(Effect.runSync(readForm({ file, form, given: { left: 1, right: 2 } }))).toEqual({ left: 1, right: 2 });
	expect(refusalOf(readForm({ file, form, given: { left: 'one' } }))).toEqual({ file, mistakes: [{ path: 'left', message: 'Expected number' }, { path: 'right', message: 'Missing key' }] });
});

describe('readJsonOfForm', () => {
	const form = Schema.Struct({ left: Schema.Int, right: Schema.Int });
	const read = (text: string) => readJsonOfForm({ ...filesOf(bytesOf(text)), form });

	it('gives the JSON of a file of that form', () => {
		expect(Effect.runSync(read('{ "left": 1, "right": 2 }'))).toEqual({ left: 1, right: 2 });
	});

	it('refuses another form with everything that is wrong, each at its place', () => {
		expect(refusalOf(read('{ "left": 1.5, "middle": 0 }'))).toEqual({
			file,
			mistakes: [
				{ path: 'middle', message: 'Expected no excess property' },
				{ path: 'left', message: 'Expected an integer' },
				{ path: 'right', message: 'Missing key' },
			],
		});
		expect(refusalOf(read('[1, 2]'))).toEqual(refusalFor('Expected object'));
	});

	it('refuses a file that is not there, and one that is no JSON', () => {
		expect(refusalOf(readJsonOfForm({ ...NO_FILE, form }))).toEqual(refusalFor('is missing'));
		expect(refusalOf(read('{')).mistakes[0].message).toMatch(/^cannot be read as JSON/);
	});
});
