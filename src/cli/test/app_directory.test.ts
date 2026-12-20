/** A directory read into `AppFiles`, on files this test writes in a folder of its own. */
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { readApp } from '../../index.ts';
import { validApp } from '../../test/test_app.ts';
import { readAppDirectory, readFolderOfApp, readTypeSourcesOfDirectory, UnreadableDirectory } from '../app_directory.ts';

const folder = mkdtempSync(join(tmpdir(), 'tomaton-app-directory-'));
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

/** Writes `files` into a new directory of `folder` named `name`, and gives its path. */
const writeDirectory = ({ name, files }: { readonly name: string; readonly files: ReadonlyMap<string, Uint8Array> }): string => {
	const directory = join(folder, name);
	for (const [path, bytes] of files) {
		mkdirSync(dirname(join(directory, path)), { recursive: true });
		writeFileSync(join(directory, path), bytes);
	}
	return directory;
};

const failureOf = (directory: string) => Effect.runSync(Effect.flip(readAppDirectory(directory)));

describe('readAppDirectory', () => {
	it('reads every file, by its path from the directory written with /, in order, as the bytes that were written', () => {
		const files = validApp();
		const read = Effect.runSync(readAppDirectory(writeDirectory({ name: 'valid', files })));
		expect([...read.keys()]).toEqual([...files.keys()].sort());
		for (const [path, bytes] of files) {
			expect(read.get(path), path).toEqual(bytes);
		}
	});

	it('gives what readApp takes as a valid app', () => {
		const read = Effect.runSync(readAppDirectory(writeDirectory({ name: 'checked', files: validApp() })));
		expect(Effect.runSync(readApp(read)).agents).toHaveLength(2);
	});

	it('leaves out what is hidden: a file or folder whose name starts with a dot', () => {
		const files = new Map([...validApp(), ['.DS_Store', new Uint8Array([1])], ['metadata/.notes/todo.md', new Uint8Array([2])], ['schema/.tomaton.json.swp', new Uint8Array([3])]]);
		const read = Effect.runSync(readAppDirectory(writeDirectory({ name: 'hidden', files })));
		expect([...read.keys()].filter((path) => path.includes('/.') || path.startsWith('.'))).toEqual([]);
		expect(read.size).toBe(validApp().size);
	});

	it('refuses a directory that is not there, or is a file', () => {
		expect(failureOf(join(folder, 'nowhere'))).toBeInstanceOf(UnreadableDirectory);
		const file = join(writeDirectory({ name: 'a-file', files: new Map([['only.txt', new Uint8Array()]]) }), 'only.txt');
		expect(failureOf(file)).toEqual(new UnreadableDirectory({ path: file, message: 'is not a directory' }));
	});

	it('refuses a link, since an app is files', () => {
		const directory = writeDirectory({ name: 'linked', files: validApp() });
		symlinkSync(join(directory, 'manifest.json'), join(directory, 'schema', 'link.json'));
		expect(failureOf(directory)).toEqual(new UnreadableDirectory({ path: join(directory, 'schema', 'link.json'), message: 'is neither a file nor a folder: an app is files' }));
	});
});

describe('readFolderOfApp', () => {
	it("reads one folder of an app's folder, each file by its path in the app", () => {
		const files = validApp();
		const read = Effect.runSync(readFolderOfApp({ directory: writeDirectory({ name: 'one-folder', files }), folder: 'schema' }));
		expect(read.map(([path]) => path)).toEqual([...files.keys()].filter((path) => path.startsWith('schema/')).sort());
		expect(new Map(read).get('schema/tomaton.json')).toEqual(files.get('schema/tomaton.json'));
	});

	it('reads nothing of a folder that is not there', () => {
		expect(Effect.runSync(readFolderOfApp({ directory: writeDirectory({ name: 'no-folder', files: validApp() }), folder: 'missing' }))).toEqual([]);
	});
});

describe('readTypeSourcesOfDirectory', () => {
	it('reads the manifest, schema/ and metadata/, and nothing of the frontend', () => {
		const files = validApp();
		const read = Effect.runSync(readTypeSourcesOfDirectory(writeDirectory({ name: 'type-sources', files })));
		expect([...read.keys()].sort()).toEqual([...files.keys()].filter((path) => !path.startsWith('frontend/')).sort());
		expect(read.get('schema/tomaton.json')).toEqual(files.get('schema/tomaton.json'));
	});

	it('reads a folder with no metadata/', () => {
		const files = new Map([...validApp()].filter(([path]) => !path.startsWith('metadata/')));
		const read = Effect.runSync(readTypeSourcesOfDirectory(writeDirectory({ name: 'no-metadata', files })));
		expect([...read.keys()].some((path) => path.startsWith('metadata/'))).toBe(false);
	});

	it('fails for a folder with no manifest.json', () => {
		const files = new Map([...validApp()].filter(([path]) => path !== 'manifest.json'));
		const failure = Effect.runSync(Effect.flip(readTypeSourcesOfDirectory(writeDirectory({ name: 'no-manifest', files }))));
		expect(failure.path).toBe(join(folder, 'no-manifest', 'manifest.json'));
	});
});
