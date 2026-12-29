import { describe, expect, it } from 'vitest';
import { WHOLE_APP } from '../failure.ts';
import { checkFolder, checkLayout } from '../layout.ts';
import { APP_LIMITS } from '../limits.ts';
import { bytesOf, exampleApp } from '../../schema/sync/test/making.ts';
import { refusalOrNone } from '../../test/making.ts';

const EMPTY = new Uint8Array();
const { maxFiles, maxBytes } = APP_LIMITS.wholeApp;
const refusalWith = (others: Parameters<typeof exampleApp>[0]) => refusalOrNone(checkLayout(exampleApp(others)));
/** The example with files added until it has `count`. */
const withFileCount = (count: number) => Object.fromEntries(Array.from({ length: count - exampleApp().size }, (_, number) => [`schema/${number}`, EMPTY]));

describe('checkLayout', () => {
	it('takes the example, and leaves what is in a folder to that folder', () => {
		expect(refusalWith({})).toBeUndefined();
		expect(refusalWith({ 'schema/more.json': EMPTY, 'metadata/more.md': EMPTY, 'frontend/more.js': EMPTY })).toBeUndefined();
	});

	it(`takes ${maxFiles} files, and refuses more`, () => {
		expect(refusalWith(withFileCount(maxFiles))).toBeUndefined();
		expect(refusalWith(withFileCount(maxFiles + 1))).toEqual({ file: WHOLE_APP, mistakes: [{ path: '', message: 'has 257 files, and may have at most 256' }] });
	});

	it('takes files of 10 MB together, and refuses more', () => {
		const total = (bytes: number) => refusalOrNone(checkLayout(new Map([['frontend/script.js', new Uint8Array(maxBytes / 2)], ['frontend/styles.css', new Uint8Array(bytes - maxBytes / 2)]])));
		expect(total(maxBytes)).toBeUndefined();
		expect(total(maxBytes + 1)).toEqual({ file: WHOLE_APP, mistakes: [{ path: '', message: 'takes 10485761 bytes unfolded, and may take at most 10 MB' }] });
	});

	it.each(['README.md', 'fe/view/main.tsx', '/manifest.json', 'manifestxjson', 'schema', 'schema-src/build.ts'])('refuses %s, which has no place, saying what an app holds', (file) => {
		expect(refusalWith({ [file]: EMPTY })).toEqual({ file, mistakes: [{ path: '', message: 'has no place in an app: an app holds manifest.json, schema/, metadata/ and frontend/' }] });
	});
});

describe('checkFolder', () => {
	const check = (...paths: ReadonlyArray<string>) =>
		refusalOrNone(checkFolder({ files: new Map(paths.map((path) => [path, bytesOf('')])), folder: 'notes/', places: [/^notes\/[a-z]+\.md$/], required: 'notes/first.md', holds: '<name>.md' }));

	it('takes a folder with the file it must have, and passes over what is outside it', () => {
		expect(check('notes/first.md', 'notes/second.md', 'more.json')).toBeUndefined();
	});

	it('refuses the first file, as the paths sort, that has no place, and then a folder without the file it must have', () => {
		expect(check('notes/b.json', 'notes/a.json')).toEqual({ file: 'notes/a.json', mistakes: [{ path: '', message: 'has no place in an app: notes/ holds <name>.md' }] });
		expect(check('notes/second.md')).toEqual({ file: 'notes/first.md', mistakes: [{ path: '', message: 'is missing: every app has it' }] });
	});
});
