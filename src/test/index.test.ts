/** What the package gives to code outside it: its entries, what each exports, and what each loads. */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import packageJson from '../../package.json' with { type: 'json' };
import * as directory from '../cli/app_directory.ts';
import * as appFolder from '../cli/app_folder.ts';
import * as build from '../cli/build_app.ts';
import * as filePass from '../frame/file_pass.ts';
import * as framePage from '../frame/frame_page.ts';
import * as main from '../index.ts';
import * as testApps from './test_app.ts';

const PACKAGE = fileURLToPath(new URL('../..', import.meta.url));
const SOURCES = join(PACKAGE, 'src');

/** The source file of each entry of the package, by the entry. */
const SOURCES_OF_ENTRIES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(packageJson.exports).map(([entry, targets]) => [entry, targets['tomatonapp-sources']]));

/** What a file imports from, whichever way it is written. */
const importsOf = (file: string): ReadonlyArray<string> =>
	[...readFileSync(file, 'utf8').matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g)].map((found) => found[1] ?? '');

const isImportingFromNode = (file: string): boolean => importsOf(file).some((imported) => imported.startsWith('node:'));

/** The files of the package that importing `file` loads, `file` included. */
const filesReachedFrom = (file: string, reached: Set<string> = new Set()): ReadonlySet<string> => {
	if (!reached.has(file)) {
		reached.add(file);
		for (const imported of importsOf(file).filter((path) => path.startsWith('.') && path.endsWith('.ts'))) {
			filesReachedFrom(join(dirname(file), imported), reached);
		}
	}
	return reached;
};

/** The files an entry loads. */
const filesReachedFromEntry = (entry: string): ReadonlyArray<string> => [...filesReachedFrom(join(PACKAGE, SOURCES_OF_ENTRIES[entry] ?? 'missing'))];

/** The packages that an entry loads, but this one. */
const packagesReachedFromEntry = (entry: string): ReadonlyArray<string> =>
	[...new Set(filesReachedFromEntry(entry).flatMap(importsOf))].filter((imported) => !imported.startsWith('.')).sort();

/** The TypeScript files under `src/`, by their paths from it. */
const sourceFiles = readdirSync(SOURCES, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts'));

/** The folder `node_modules/<name>` of the nearest folder from `folder` up that has one, where Node finds the package `name`. */
const folderInNodeModules = ({ name, folder }: { readonly name: string; readonly folder: string }): string => {
	const found = join(folder, 'node_modules', name);
	if (existsSync(found) || dirname(folder) === folder) {
		return found;
	}
	return folderInNodeModules({ name, folder: dirname(folder) });
};

/** Whether the package `name` is linked here (a workspace, or `npm link`), and so read from its sources: its folder in `node_modules` is a link to a folder outside it. */
const isLinkedPackage = (name: string): boolean => lstatSync(folderInNodeModules({ name, folder: PACKAGE })).isSymbolicLink();

/** Where a file an entry was resolved to is: among a package's sources (`src/`, `.ts`), in its build (`dist/`, `.js`), or elsewhere. */
const readFromOf = (file: string): 'sources' | 'build' | 'elsewhere' => {
	if (/[/\\]src[/\\][^]*\.ts$/u.test(file)) {
		return 'sources';
	}
	if (/[/\\]dist[/\\][^]*\.js$/u.test(file)) {
		return 'build';
	}
	return 'elsewhere';
};

describe('the entries', () => {
	it('are these, each named by its built files, and by its source under the condition `tomatonapp-sources`', () => {
		expect(SOURCES_OF_ENTRIES).toEqual({
			'.': './src/index.ts',
			'./directory': './src/cli/app_directory.ts',
			'./app-folder': './src/cli/app_folder.ts',
			'./build': './src/cli/build_app.ts',
			'./frame-page': './src/frame/frame_page.ts',
			'./file-pass': './src/frame/file_pass.ts',
			'./test': './src/test/test_app.ts',
		});
		for (const [entry, source] of Object.entries(SOURCES_OF_ENTRIES)) {
			const built = source
				.replace('./src/', './dist/')
				.replace(/\.ts$/u, '');
			expect(packageJson.exports[entry as keyof typeof packageJson.exports]).toEqual({ 'tomatonapp-sources': source, types: `${built}.d.ts`, default: `${built}.js` });
		}
	});

	it('give the main one: the checks, what they fail with, the reading of a valid app, where its files are, what a session needs, and what its frame needs', () => {
		expect(Object.keys(main).sort()).toEqual(
			[
				'validateApp',
				'validateAppSchema',
				'InvalidApp',
				'messageOfInvalidApp',
				'APP_LIMITS',
				'checkSquarePngFile',
				'Manifest',
				'readManifest',
				'DisplayStrings',
				'readLocaleDirectories',
				'MANIFEST_FILE',
				'MAIN_FILE',
				'INIT_FILE',
				'INITIAL_CONTEXT_FILE',
				'DEFAULT_CONFIG_FILE',
				'agentFilesOf',
				'configFieldsOf',
				'validateConfig',
				'InvalidConfig',
				'displayStringsFileOf',
				'appStringsFileOf',
				'descriptionFileOf',
				'PICTURE_FILE',
				'APP_ICON_FILE',
				'agentIconFileOf',
				'makeSyncTomaton',
				'makeSyncFunctions',
				'seedRandom',
				'framePageAndCspOf',
				'MESSAGES_VERSION',
				'readFrontendTypes',
			].sort(),
		);
	});

	it("give, in each other one, what reads an app's folder, what finds it, what builds it, the frame's page, the file pass, and the apps for tests", () => {
		const exportsOf = (entry: object): ReadonlyArray<string> => Object.keys(entry).sort();
		expect(exportsOf(directory)).toEqual(['UnreadableDirectory', 'readAppDirectory', 'readFolderOfApp', 'readTypeSourcesOfDirectory']);
		expect(exportsOf(appFolder)).toEqual(['APPS_FOLDERS', 'NoAppCalled', 'NoSuchFolder', 'SeveralAppsCalled', 'messageOfAppFolderFailure', 'requireAppFolder', 'shownPath']);
		expect(exportsOf(build)).toEqual(['InvalidBuiltApp', 'NoManifest', 'OutDirectoryRefused', 'buildApp', 'builtAppInWords', 'messageOfBuildFailure']);
		expect(exportsOf(framePage)).toEqual(['framePageAndCspOf']);
		expect(exportsOf(filePass)).toEqual(['FilePassKeyMissing', 'makeFilePass', 'readFilePass', 'readFilePassEndTime']);
		expect(exportsOf(testApps)).toEqual(
			[
				'pickUp',
				'take',
				'PASS',
				'allAtOnce',
				'nameNumber',
				'ownNumber',
				'guess',
				'nothingToChoose',
				'wholeAppOf',
				'validApp',
				'changedApp',
				'MANIFEST',
				'ENGLISH_DISPLAY_STRINGS',
				'ENGLISH_APP_STRINGS',
				'ENGLISH_DESCRIPTION',
				'JAPANESE_DISPLAY_STRINGS',
				'JAPANESE_APP_STRINGS',
				'JAPANESE_DESCRIPTION',
				'bytesOf',
				'jsonBytesOf',
				'pngOf',
			].sort(),
		);
	});
});

describe('what the entries load', () => {
	it('is Effect and the tomaton alone for the main one and for the apps for tests, and so neither esbuild nor TypeScript nor a module of Node, which a Worker lacks', () => {
		for (const entry of ['.', './test']) {
			const others = packagesReachedFromEntry(entry).filter((imported) => imported !== 'effect' && !imported.startsWith('effect/'));
			expect(others, entry).toEqual(entry === '.' ? ['@tomatonapp/tomaton'] : []);
		}
		expect(filesReachedFromEntry('.').length).toBeGreaterThan(30);
	});

	it("is Effect alone, and nothing of the package, for the frame's page and for the file pass, so that a Worker takes no check of an app with them", () => {
		expect(filesReachedFromEntry('./frame-page')).toHaveLength(1);
		expect(packagesReachedFromEntry('./frame-page')).toEqual(['effect', 'effect/encoding/Base64']);
		expect(filesReachedFromEntry('./file-pass')).toHaveLength(1);
		expect(packagesReachedFromEntry('./file-pass')).toEqual(['effect', 'effect/encoding/Base64Url']);
	});

	it("is a module of Node's own for no file outside cli/", () => {
		const outside = sourceFiles.filter((file) => !file.split(sep).includes('test') && !file.startsWith(`cli${sep}`));
		expect(outside.length).toBeGreaterThan(30);
		expect(outside.filter((file) => isImportingFromNode(join(SOURCES, file)))).toEqual([]);
	});
});

describe('the three parts of schema/', () => {
	/** The source files of `schema/<part>/` that import, by a relative path, from a folder of `schema/` that is none of `allowed`. */
	const filesImportingFromOthers = ({ part, allowed }: { readonly part: string; readonly allowed: ReadonlyArray<string> }): ReadonlyArray<string> => {
		const schema = join(SOURCES, 'schema') + sep;
		const partsImportedBy = (file: string): ReadonlyArray<string> =>
			importsOf(join(SOURCES, file))
				.filter((imported) => imported.startsWith('.'))
				.map((imported) => join(dirname(join(SOURCES, file)), imported))
				.filter((imported) => imported.startsWith(schema))
				.map((imported) => imported.slice(schema.length).split(sep)[0] ?? '');
		const files = sourceFiles.filter((file) => file.startsWith(join('schema', part) + sep) && !file.split(sep).includes('test'));
		expect(files.length).toBeGreaterThan(5);
		return files.filter((file) => partsImportedBy(file).some((imported) => !allowed.includes(imported)));
	};

	it('import nothing of `sync/` or `async/` in `shared/`, and nothing of each other in those two', () => {
		expect(filesImportingFromOthers({ part: 'shared', allowed: ['shared'] })).toEqual([]);
		expect(filesImportingFromOthers({ part: 'sync', allowed: ['shared', 'sync'] })).toEqual([]);
		expect(filesImportingFromOthers({ part: 'async', allowed: ['shared', 'async'] })).toEqual([]);
	});
});

describe('the other packages', () => {
	it('are the tomaton alone: no file imports another of `@tomatonapp`, nor a file outside the package, and package.json names no other', () => {
		const isOfAnotherPackage = ({ file, imported }: { readonly file: string; readonly imported: string }): boolean =>
			imported.startsWith('.') ? !join(dirname(join(SOURCES, file)), imported).startsWith(PACKAGE) : imported.startsWith('@tomatonapp/') && imported !== '@tomatonapp/tomaton';
		expect(sourceFiles.filter((file) => importsOf(join(SOURCES, file)).some((imported) => isOfAnotherPackage({ file, imported })))).toEqual([]);
		expect(Object.keys({ ...packageJson.dependencies, ...packageJson.devDependencies }).filter((name) => name.startsWith('@tomatonapp/'))).toEqual(['@tomatonapp/tomaton']);
	});

	it('give @tomatonapp/tomaton from its sources where it is linked, not from what its build wrote, and from its build where it is installed', () => {
		const file = fileURLToPath(import.meta.resolve('@tomatonapp/tomaton'));
		expect({ readFrom: readFromOf(file), isThere: existsSync(file) }).toEqual({ readFrom: isLinkedPackage('@tomatonapp/tomaton') ? 'sources' : 'build', isThere: true });
	});
});

describe('the commands', () => {
	it('are files that a computer runs as programs', () => {
		const commands = ['validate', 'write_spec', 'write_frontend_types', 'build', 'typecheck'];
		expect(commands.map((name) => readFileSync(join(SOURCES, 'cli', `${name}.ts`), 'utf8').split('\n')[0])).toEqual(commands.map(() => '#!/usr/bin/env node'));
	});

	it('are the programs the package names, each by its built file', () => {
		expect(packageJson.bin).toEqual({
			'tomaton-app-validate': './dist/cli/validate.js',
			'tomaton-app-spec': './dist/cli/write_spec.js',
			'tomaton-app-types': './dist/cli/write_frontend_types.js',
			'tomaton-app-build': './dist/cli/build.js',
			'tomaton-app-typecheck': './dist/cli/typecheck.js',
		});
	});
});
