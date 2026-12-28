/** What the package gives to code outside it, and `readApp`, the whole check in order. */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import packageJson from '../../package.json' with { type: 'json' };
import * as tomatonApp from '../index.ts';
import { readApp } from '../index.ts';
import { bytesOf, changedApp, ENGLISH_DISPLAY_STRINGS, jsonBytesOf, MANIFEST, pngOf, refusalOf, validApp, valueOf, TAKER_TEXT } from './test_app.ts';

/** Whether a file's text imports from one of Node's own modules (`node:fs`, `node:path`, ...). */
const isImportingFromNode = (file: string): boolean => /(?:\bfrom|\bimport)\s*\(?\s*['"]node:/.test(readFileSync(file, 'utf8'));

/** Every file of the package that `entry` imports, and that those import, `entry` included: what an import of `entry` loads. */
const filesReachedFrom = (entry: string): ReadonlySet<string> => {
	const reached = new Set<string>();
	const toVisit = [entry];
	for (let file = toVisit.pop(); file !== undefined; file = toVisit.pop()) {
		if (!reached.has(file)) {
			reached.add(file);
			const imported = [...readFileSync(file, 'utf8').matchAll(/from '(\.{1,2}\/[^']+\.ts)'/g)].map((found) => join(dirname(file), found[1] ?? ''));
			toVisit.push(...imported);
		}
	}
	return reached;
};

/** The folder `node_modules/<name>` of the nearest folder from `folder` up that has one, where Node finds the package `name`. */
const folderInNodeModules = ({ name, folder }: { readonly name: string; readonly folder: string }): string => {
	const found = join(folder, 'node_modules', name);
	if (existsSync(found) || dirname(folder) === folder) {
		return found;
	}
	return folderInNodeModules({ name, folder: dirname(folder) });
};

/** Whether the package `name` is linked here (a workspace, or `npm link`), and so read from its sources: its folder in `node_modules` is a link to a folder outside it. */
const isLinkedPackage = (name: string): boolean => lstatSync(folderInNodeModules({ name, folder: fileURLToPath(new URL('../..', import.meta.url)) })).isSymbolicLink();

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

/** The source each entry of the package names under the condition `tomatonapp-sources`, by the entry. */
const SOURCES_OF_ENTRIES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(packageJson.exports).map(([entry, targets]) => [entry, targets['tomatonapp-sources']]));

describe('@tomatonapp/tomaton-app', () => {
	it("exports readApp, the forms of the manifest and the display strings and where the files a site reads back or serves are, what a check fails with, every limit, the check of an icon, the frame's page and its policy, and the generator of an app's frontend types, in one object", () => {
		expect(Object.keys(tomatonApp).sort()).toEqual(
			[
				'readApp',
				'DisplayStrings',
				'displayStringsFileOf',
				'appStringsFileOf',
				'descriptionFileOf',
				'PICTURE_FILE',
				'APP_ICON_FILE',
				'agentIconFileOf',
				'MANIFEST_FILE',
				'LOCALE_PATTERN',
				'LOCALE_DIRECTORY_PATTERN',
				'Manifest',
				'APP_SCHEMA_VERSION',
				'InvalidApp',
				'messageOfInvalidApp',
				'WHOLE_APP',
				'REQUIRED_FILES',
				'APP_LIMITS',
				'checkSquarePngFile',
				'framePageAndCspOf',
				'frontendTypesOf',
				'MESSAGES_VERSION',
				'readFrontendTypes',
			].sort(),
		);
	});

	it("reaches no file that imports from Node's own modules, so that a Worker may import it", () => {
		const reached = filesReachedFrom(fileURLToPath(new URL('../index.ts', import.meta.url)));
		expect(reached.size).toBeGreaterThan(10);
		expect([...reached].filter(isImportingFromNode)).toEqual([]);
	});

	it("has no file outside cli/, the command line, that imports from Node's own modules", () => {
		const sourceFolder = fileURLToPath(new URL('..', import.meta.url));
		const outsideCli = readdirSync(sourceFolder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts') && !file.split(sep).includes('test') && !file.startsWith(`cli${sep}`));
		expect(outsideCli.length).toBeGreaterThan(10);
		expect(outsideCli.filter((file) => isImportingFromNode(join(sourceFolder, file)))).toEqual([]);
	});

	it('has a second entry for reading a directory, which imports from Node, apart from the main one', () => {
		expect(SOURCES_OF_ENTRIES).toMatchObject({ '.': './src/index.ts', './directory': './src/cli/app_directory.ts' });
		expect(isImportingFromNode(fileURLToPath(new URL('../cli/app_directory.ts', import.meta.url)))).toBe(true);
	});

	it("has a third entry for the frame's page alone, which imports Effect and nothing of the package, so that the sandbox's Worker takes no more of the package", () => {
		expect(SOURCES_OF_ENTRIES).toMatchObject({ './frame-page': './src/frame/frame_page.ts' });
		const imported = [...readFileSync(fileURLToPath(new URL('../frame/frame_page.ts', import.meta.url)), 'utf8').matchAll(/^import .* from '([^']+)';$/gmu)].map((found) => found[1]);
		expect(imported).toEqual(['effect', 'effect/encoding/Base64']);
	});

	it('has a fourth entry for the file pass alone, which imports Effect and nothing of the package, so that both Workers take no check of an app with it', () => {
		expect(SOURCES_OF_ENTRIES).toMatchObject({
			'.': './src/index.ts',
			'./directory': './src/cli/app_directory.ts',
			'./frame-page': './src/frame/frame_page.ts',
			'./file-pass': './src/frame/file_pass.ts',
		});
		const imported = [...readFileSync(fileURLToPath(new URL('../frame/file_pass.ts', import.meta.url)), 'utf8').matchAll(/^import .* from '([^']+)';$/gmu)].map((found) => found[1]);
		expect(imported).toEqual(['effect', 'effect/encoding/Base64Url']);
	});

	it("has two entries for what builds an app, apart from the main one since they import from Node, and esbuild: finding an app's folder, and building it", () => {
		expect(SOURCES_OF_ENTRIES).toMatchObject({ './app-folder': './src/cli/app_folder.ts', './build': './src/cli/build_app.ts' });
		expect(isImportingFromNode(fileURLToPath(new URL('../cli/app_folder.ts', import.meta.url)))).toBe(true);
		expect(isImportingFromNode(fileURLToPath(new URL('../cli/build_app.ts', import.meta.url)))).toBe(true);
	});

	it('has an entry, `test`, for the tests of other packages: the small valid app the tests share, made from Pick Up', () => {
		expect(Object.keys(packageJson.exports)).toEqual(['.', './directory', './app-folder', './build', './frame-page', './file-pass', './test']);
		expect(SOURCES_OF_ENTRIES['./test']).toBe('./src/test/test_app.ts');
	});

	it('names, for each entry, its built files, and its sources under the condition `tomatonapp-sources`', () => {
		for (const [entry, source] of Object.entries(SOURCES_OF_ENTRIES)) {
			const built = source
				.replace('./src/', './dist/')
				.replace(/\.ts$/u, '');
			expect(packageJson.exports[entry as keyof typeof packageJson.exports]).toEqual({ 'tomatonapp-sources': source, types: `${built}.d.ts`, default: `${built}.js` });
		}
	});

	it('names its programs by their built files, each of whose sources Node runs as a program', () => {
		expect(packageJson.bin).toEqual({
			'tomaton-app-validate': './dist/cli/validate.js',
			'tomaton-app-spec': './dist/cli/write_spec.js',
			'tomaton-app-types': './dist/cli/write_frontend_types.js',
			'tomaton-app-build': './dist/cli/build.js',
			'tomaton-app-typecheck': './dist/cli/typecheck.js',
		});
		const programSources = Object.values(packageJson.bin).map((built) => {
			const source = built
				.replace('./dist/', '../')
				.replace(/\.js$/u, '.ts');
			return fileURLToPath(new URL(source, import.meta.url));
		});
		expect(programSources.map((file) => readFileSync(file, 'utf8').split('\n')[0])).toEqual(programSources.map(() => '#!/usr/bin/env node'));
	});

	it('reads @tomatonapp/tomaton-v1 from its sources where it is linked, not from what its build wrote, and from its build where it is installed', () => {
		const expected = isLinkedPackage('@tomatonapp/tomaton-v1') ? 'sources' : 'build';
		for (const entry of ['@tomatonapp/tomaton-v1', '@tomatonapp/tomaton-v1/test']) {
			const file = fileURLToPath(import.meta.resolve(entry));
			expect({ readFrom: readFromOf(file), isThere: existsSync(file) }, entry).toEqual({ readFrom: expected, isThere: true });
		}
	});
});

describe('readApp', () => {
	it('reads a valid app: the manifest, the tomaton, each agent by its number, and what it says in each locale directory', () => {
		const read = valueOf(readApp(validApp()));
		expect(read.manifest).toEqual(MANIFEST);
		expect(read.tomaton.definition.actors).toEqual({ min: 2, max: 4 });
		expect(read.agents).toHaveLength(2);
		expect([...read.directories.keys()]).toEqual(['en', 'ja']);
		expect(read.directories.get('en')?.displayStrings).toEqual(ENGLISH_DISPLAY_STRINGS);
	});

	it('takes an app with nothing optional: one locale directory, no app strings, no pictures, no styles', () => {
		const files = new Map(
			[...validApp()].filter(([file]) => !file.startsWith('metadata/ja/') && !file.startsWith('metadata/images/') && file !== 'metadata/en/app-strings.json' && file !== 'frontend/styles.css'),
		);
		files.set('metadata/en/description.md', bytesOf('# Pick Up\n'));
		files.set('manifest.json', jsonBytesOf({ ...MANIFEST, localeDirectories: { 'en-US': 'en' } }));
		expect([...valueOf(readApp(files)).directories.values()].map(({ appStrings }) => appStrings)).toEqual([{}]);
	});

	// Each mistake is in a file checked later than the one before it, so the order the checks run in is what is tested.
	it.each<[string, Parameters<typeof changedApp>[0], string]>([
		['a file with no place, before the manifest', { 'README.md': bytesOf(''), 'manifest.json': bytesOf('{') }, 'README.md'],
		['the manifest, before the tomaton', { 'manifest.json': jsonBytesOf({ ...MANIFEST, agentCount: 'two' }), 'schema/tomaton.json': bytesOf('{') }, 'manifest.json'],
		['the tomaton, before an agent', { 'schema/tomaton.json': bytesOf('{}'), 'schema/agents/1.json': bytesOf('{}') }, 'schema/tomaton.json'],
		['an agent, before the strings', { 'schema/agents/1.json': bytesOf(TAKER_TEXT.replace('"start"', '"begin"')), 'metadata/en/display-strings.json': bytesOf('{}') }, 'schema/agents/1.json'],
		['the strings, before a picture', { 'metadata/en/display-strings.json': bytesOf('{}'), 'metadata/images/table.png': bytesOf('not a picture') }, 'metadata/en/display-strings.json'],
		['a picture, before the app\'s icon', { 'metadata/images/table.png': bytesOf('not a picture'), 'metadata/app-icon.png': pngOf({ width: 3, height: 4 }) }, 'metadata/images/table.png'],
		["the app's icon, before an agent's", { 'metadata/app-icon.png': pngOf({ width: 3, height: 4 }), 'metadata/agent-icons/0.png': pngOf({ width: 3, height: 4 }) }, 'metadata/app-icon.png'],
		['an icon, before the script', { 'metadata/agent-icons/0.png': pngOf({ width: 3, height: 4 }), 'frontend/script.js': new Uint8Array(5 * 1024 * 1024) }, 'metadata/agent-icons/0.png'],
		['the script, last', { 'frontend/script.js': new Uint8Array(5 * 1024 * 1024) }, 'frontend/script.js'],
	])('refuses %s', (_label, changes, file) => {
		expect(refusalOf(readApp(changedApp(changes)))?.file).toBe(file);
	});
});
