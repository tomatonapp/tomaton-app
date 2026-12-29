import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { bytesOf, exampleApp } from '../../schema/sync/test/making.ts';
import { readAppDirectory, readFolderOfApp, readTypeSourcesOfDirectory, UnreadableDirectory } from '../app_directory.ts';
import { writeDirectory } from './writing.ts';

const folder = mkdtempSync(join(tmpdir(), 'tomaton-app-directory-'));
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

const failureOf = (directory: string) => Effect.runSync(Effect.flip(readAppDirectory(directory)));

it('reads every file as its bytes, by its path in the app, in the order of the paths, and nothing hidden', () => {
	const files = exampleApp({ '.git/config': bytesOf('x'), 'schema/.DS_Store': bytesOf('x'), 'schema/agents/.notes/todo.md': bytesOf('x') });
	const directory = join(folder, 'valid');
	writeDirectory({ directory, files });
	const read = Effect.runSync(readAppDirectory(directory));
	expect(read).toEqual(exampleApp());
	expect([...read.keys()]).toEqual([...exampleApp().keys()].sort());
});

it('reads none of a folder with nothing in it', () => {
	const directory = join(folder, 'empty');
	writeDirectory({ directory, files: new Map() });
	expect(Effect.runSync(readAppDirectory(directory))).toEqual(new Map());
});

it('refuses a folder that is not there, or is a file', () => {
	expect(failureOf(join(folder, 'nowhere'))).toBeInstanceOf(UnreadableDirectory);
	const directory = join(folder, 'a-file');
	writeDirectory({ directory, files: new Map([['schema', bytesOf('')]]) });
	const file = join(directory, 'schema');
	expect(failureOf(file)).toEqual(new UnreadableDirectory({ path: file, message: 'is not a directory' }));
});

it('refuses a link, since an app is files', () => {
	const directory = join(folder, 'linked');
	writeDirectory({ directory, files: exampleApp() });
	symlinkSync(join(directory, 'schema/main.json'), join(directory, 'schema/link.json'));
	expect(failureOf(directory)).toEqual(new UnreadableDirectory({ path: join(directory, 'schema/link.json'), message: 'is neither a file nor a folder: an app is files' }));
});

/** Writes the example, without the files `leftOut` picks, into a new folder called `name`, and gives its path. */
const writeExample = ({ name, leftOut = () => false }: { readonly name: string; readonly leftOut?: (path: string) => boolean }): string => {
	const directory = join(folder, name);
	writeDirectory({ directory, files: new Map([...exampleApp()].filter(([path]) => !leftOut(path))) });
	return directory;
};
const pathsOfExample = (isTaken: (path: string) => boolean): ReadonlyArray<string> => [...exampleApp().keys()].filter(isTaken).sort();

describe('readFolderOfApp', () => {
	it("reads one folder of an app's folder, each file by its path in the app", () => {
		const read = new Map(Effect.runSync(readFolderOfApp({ directory: writeExample({ name: 'one-folder' }), folder: 'schema' })));
		expect([...read.keys()]).toEqual(pathsOfExample((path) => path.startsWith('schema/')));
		expect(read.get('schema/main.json')).toEqual(exampleApp().get('schema/main.json'));
	});

	it('reads nothing of a folder that is not there', () => {
		expect(Effect.runSync(readFolderOfApp({ directory: writeExample({ name: 'no-folder' }), folder: 'missing' }))).toEqual([]);
	});
});

describe('readTypeSourcesOfDirectory', () => {
	it('reads the manifest, schema/ and metadata/, and nothing of the frontend', () => {
		const read = Effect.runSync(readTypeSourcesOfDirectory(writeExample({ name: 'type-sources' })));
		expect([...read.keys()].sort()).toEqual(pathsOfExample((path) => !path.startsWith('frontend/')));
		expect(read.get('schema/main.json')).toEqual(exampleApp().get('schema/main.json'));
	});

	it('reads a folder with no metadata/', () => {
		const read = Effect.runSync(readTypeSourcesOfDirectory(writeExample({ name: 'no-metadata', leftOut: (path) => path.startsWith('metadata/') })));
		expect([...read.keys()].some((path) => path.startsWith('metadata/'))).toBe(false);
	});

	it('fails for a folder with no manifest.json', () => {
		const directory = writeExample({ name: 'no-manifest', leftOut: (path) => path === 'manifest.json' });
		expect(Effect.runSync(Effect.flip(readTypeSourcesOfDirectory(directory))).path).toBe(join(directory, 'manifest.json'));
	});
});
