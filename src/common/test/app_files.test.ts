/** An app as data, and a file of it read as text, as JSON and as a form. */
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { byteSizeOf, bytesInWords, checkFileSize, decodeFile, filesMatching, readJson, readJsonFile, readText, requireBytes } from '../app_files.ts';
import { bytesOf, refusalOf, valueOf } from '../../test/test_app.ts';

const files = new Map([
	['notes/hello.txt', bytesOf('héllo')],
	['notes/deeper/list.json', bytesOf('[1, 2]')],
	['broken.json', bytesOf('{ "a": ')],
	['latin1.txt', new Uint8Array([0x68, 0xe9])],
	['marked.txt', new Uint8Array([0xef, 0xbb, 0xbf, 0x68, 0x69])],
]);

describe('requireBytes and byteSizeOf', () => {
	it('give the bytes of a file, and how many there are', () => {
		expect(valueOf(requireBytes({ files, file: 'notes/hello.txt' }))).toEqual(bytesOf('héllo'));
		expect(valueOf(byteSizeOf({ files, file: 'notes/hello.txt' }))).toBe(6);
	});

	it('fail, naming the file, when the app has no such file', () => {
		expect(refusalOf(requireBytes({ files, file: 'notes/other.txt' }))).toEqual({ file: 'notes/other.txt', reasons: [{ path: '', message: 'is missing' }] });
	});
});

describe('filesMatching', () => {
	it('gives the files whose path matches a place, in order', () => {
		expect(filesMatching({ files, place: /^notes\// })).toEqual(['notes/deeper/list.json', 'notes/hello.txt']);
		expect(filesMatching({ files, place: /\.json$/ })).toEqual(['broken.json', 'notes/deeper/list.json']);
	});
});

describe('bytesInWords', () => {
	it('says a limit in megabytes or kilobytes when it is a whole number of them, and in bytes otherwise', () => {
		expect(bytesInWords(4 * 1024 * 1024)).toBe('4 MB');
		expect(bytesInWords(64 * 1024)).toBe('64 KB');
		expect(bytesInWords(1000)).toBe('1000 bytes');
	});
});

describe('checkFileSize', () => {
	it('takes a file of at most the size given', () => {
		expect(refusalOf(checkFileSize({ files, file: 'notes/hello.txt', maxBytes: 6 }))).toBeUndefined();
	});

	it('refuses a larger one, or one that is missing', () => {
		expect(refusalOf(checkFileSize({ files, file: 'notes/hello.txt', maxBytes: 5 }))).toEqual({ file: 'notes/hello.txt', reasons: [{ path: '', message: 'takes 6 bytes, and may take at most 5 bytes' }] });
		expect(refusalOf(checkFileSize({ files, file: 'notes/other.txt', maxBytes: 5 }))?.reasons).toEqual([{ path: '', message: 'is missing' }]);
	});
});

describe('readText', () => {
	it('reads text in UTF-8, without the byte order mark it may start with', () => {
		expect(valueOf(readText({ files, file: 'notes/hello.txt' }))).toBe('héllo');
		expect(valueOf(readText({ files, file: 'marked.txt' }))).toBe('hi');
	});

	it('fails when a file is not text in UTF-8', () => {
		expect(refusalOf(readText({ files, file: 'latin1.txt' }))).toEqual({ file: 'latin1.txt', reasons: [{ path: '', message: 'is not text in UTF-8' }] });
	});
});

describe('readJson', () => {
	it('reads JSON', () => {
		expect(valueOf(readJson({ files, file: 'notes/deeper/list.json' }))).toEqual([1, 2]);
	});

	it('fails, saying why, when a file is not JSON', () => {
		const refusal = refusalOf(readJson({ files, file: 'broken.json' }));
		expect(refusal?.file).toBe('broken.json');
		expect(refusal?.reasons[0]?.message).toMatch(/^cannot be read as JSON \(.+\)$/);
	});
});

describe('decodeFile and readJsonFile', () => {
	const Pair = Schema.Struct({ left: Schema.Int, right: Schema.Int });

	it('read a value with a schema', () => {
		expect(valueOf(decodeFile({ schema: Pair, value: { left: 1, right: 2 }, file: 'pair.json' }))).toEqual({ left: 1, right: 2 });
	});

	it('fail with everything the schema finds wrong, each where it is in the file, a key it has no place for included', () => {
		expect(refusalOf(decodeFile({ schema: Pair, value: { left: 1.5, middle: 0 }, file: 'pair.json' }))).toEqual({
			file: 'pair.json',
			reasons: [
				{ path: 'middle', message: 'unknown key' },
				{ path: 'left', message: 'Expected an integer' },
				{ path: 'right', message: 'Missing key' },
			],
		});
	});

	it('read a file as JSON first', () => {
		expect(refusalOf(readJsonFile({ files, file: 'notes/deeper/list.json', schema: Pair }))?.reasons).toEqual([{ path: '', message: 'Expected object' }]);
		expect(refusalOf(readJsonFile({ files, file: 'missing.json', schema: Pair }))?.reasons).toEqual([{ path: '', message: 'is missing' }]);
	});
});
