/** An app built from its folder and written as a directory, on app folders this test writes in a folder of its own from Pick Up's small app. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { Effect } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { InvalidApp } from '../../app/failure.ts';
import { validApp } from '../../test/test_app.ts';
import { validateApp } from '../../validate_app.ts';
import { readAppDirectory, UnreadableDirectory } from '../app_directory.ts';
import { buildApp, builtAppInWords, InvalidBuiltApp, messageOfBuildFailure, NoManifest, OutDirectoryRefused } from '../build_app.ts';
import { NoViewer, ViewerDoesNotBuild } from '../viewer_bundle.ts';

const folder = mkdtempSync(join(tmpdir(), 'tomaton-app-build-'));
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

/** A viewer that builds, with styles. */
const VIEWER = "import './look.css';\nfunction drawTheStage(): void {\n\tdocument.body.textContent = 'Pick Up';\n}\ndrawTheStage();\n";

/** What an app's folder holds beside its viewer: Pick Up's small app with no frontend built. */
const sourcesOfApp = (): Map<string, Uint8Array> => new Map([...validApp()].filter(([path]) => !path.startsWith('frontend/')));

/** Writes an app's folder named `name`: `files`, and `viewer` as `fe/view/main.ts` with `look.css` beside it when it `hasViewer`; gives its path. */
const writeAppFolder = ({
	name,
	files = sourcesOfApp(),
	viewer = VIEWER,
	hasViewer = true,
}: {
	readonly name: string;
	readonly files?: ReadonlyMap<string, Uint8Array>;
	readonly viewer?: string;
	readonly hasViewer?: boolean;
}): string => {
	const appFolder = join(folder, name);
	const encoder = new TextEncoder();
	const written = new Map(files);
	if (hasViewer) {
		written.set('fe/view/main.ts', encoder.encode(viewer));
		written.set('fe/view/look.css', encoder.encode('body {\n\tmargin: 0;\n}\n'));
	}
	for (const [path, bytes] of written) {
		mkdirSync(dirname(join(appFolder, path)), { recursive: true });
		writeFileSync(join(appFolder, path), bytes);
	}
	return appFolder;
};

/** Every file under `directory`, by its path from it written with `/`, in order. */
const filesUnder = (directory: string): ReadonlyArray<string> =>
	readdirSync(directory, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/'))
		.sort();

const build = ({ appFolder, outDirectory }: { readonly appFolder: string; readonly outDirectory: string }) => Effect.runPromise(buildApp({ appFolder, outDirectory }));

const failureOf = ({ appFolder, outDirectory }: { readonly appFolder: string; readonly outDirectory: string }) => Effect.runPromise(Effect.flip(buildApp({ appFolder, outDirectory })));

describe('buildApp', () => {
	it('writes the manifest, schema/ and metadata/ as they are, and the viewer built as frontend/script.js and frontend/styles.css, and gives what it wrote', async () => {
		const appFolder = writeAppFolder({ name: 'whole' });
		const outDirectory = join(folder, 'whole-out');
		const files = await build({ appFolder, outDirectory });
		const sources = [...sourcesOfApp().keys()];
		expect(filesUnder(outDirectory)).toEqual([...sources, 'frontend/script.js', 'frontend/styles.css'].sort());
		expect([...files.keys()].sort()).toEqual(filesUnder(outDirectory));
		for (const path of sources) {
			expect(readFileSync(join(outDirectory, path)).equals(readFileSync(join(appFolder, path))), path).toBe(true);
		}
		expect(readFileSync(join(outDirectory, 'frontend', 'script.js'), 'utf8')).toContain('drawTheStage');
		expect(readFileSync(join(outDirectory, 'frontend', 'styles.css'), 'utf8')).toContain('margin:0');
	});

	it('writes an app that is valid when it is read from the directory', async () => {
		const appFolder = writeAppFolder({ name: 'valid' });
		const outDirectory = join(folder, 'valid-out');
		await build({ appFolder, outDirectory });
		expect(Effect.runSync(readAppDirectory(outDirectory).pipe(Effect.flatMap(validateApp)))).toBeUndefined();
	});

	it("leaves out the rest of the app's folder and what is hidden", async () => {
		const files = new Map([...sourcesOfApp(), ['README.md', new Uint8Array([1])], ['schema-src/write.ts', new Uint8Array([2])], ['metadata/.notes.md', new Uint8Array([3])]]);
		const appFolder = writeAppFolder({ name: 'more', files });
		const outDirectory = join(folder, 'more-out');
		await build({ appFolder, outDirectory });
		expect(filesUnder(outDirectory).filter((path) => path.startsWith('README') || path.startsWith('schema-src/') || path.includes('/.'))).toEqual([]);
	});

	it('writes no styles for a viewer that imports none', async () => {
		const appFolder = writeAppFolder({ name: 'unstyled', viewer: 'document.title = "Pick Up";\n' });
		const outDirectory = join(folder, 'unstyled-out');
		expect([...(await build({ appFolder, outDirectory })).keys()]).not.toContain('frontend/styles.css');
		expect(existsSync(join(outDirectory, 'frontend', 'styles.css'))).toBe(false);
	});

	it("writes the app's own dist/, and a directory that holds an app afresh", async () => {
		const appFolder = writeAppFolder({ name: 'again' });
		const outDirectory = join(appFolder, 'dist');
		await build({ appFolder, outDirectory });
		writeFileSync(join(outDirectory, 'left-over.txt'), 'old');
		await build({ appFolder, outDirectory });
		expect(filesUnder(outDirectory)).not.toContain('left-over.txt');
		expect(filesUnder(outDirectory)).toContain('manifest.json');
	});

	it('refuses a folder with no manifest.json, which is not an app yet', async () => {
		const appFolder = writeAppFolder({ name: 'no-manifest', files: new Map([...sourcesOfApp()].filter(([path]) => path !== 'manifest.json')) });
		expect(await failureOf({ appFolder, outDirectory: join(folder, 'no-manifest-out') })).toEqual(new NoManifest({ manifestFile: join(appFolder, 'manifest.json') }));
	});

	it("refuses to write the app's folder, a folder in it but its dist/, or one that holds it, which would remove the app's own files", async () => {
		const appFolder = writeAppFolder({ name: 'overlaps' });
		for (const outDirectory of [appFolder, join(appFolder, 'schema'), join(appFolder, 'out'), folder]) {
			expect(await failureOf({ appFolder, outDirectory })).toEqual(new OutDirectoryRefused({ outDirectory, appFolder, reason: 'overlaps the app' }));
		}
		expect(existsSync(join(appFolder, 'schema', 'main.json'))).toBe(true);
	});

	it('refuses a file, and a directory that holds something that is not an app, and writes nothing there', async () => {
		const appFolder = writeAppFolder({ name: 'elsewhere' });
		const file = join(folder, 'a-file');
		writeFileSync(file, 'kept');
		expect(await failureOf({ appFolder, outDirectory: file })).toEqual(new OutDirectoryRefused({ outDirectory: file, appFolder, reason: 'not a directory' }));
		const notAnApp = join(folder, 'not-an-app');
		mkdirSync(notAnApp);
		writeFileSync(join(notAnApp, 'notes.txt'), 'kept');
		expect(await failureOf({ appFolder, outDirectory: notAnApp })).toEqual(new OutDirectoryRefused({ outDirectory: notAnApp, appFolder, reason: 'not an app' }));
		expect(filesUnder(notAnApp)).toEqual(['notes.txt']);
	});

	it('refuses an app with no viewer, and one whose viewer does not build', async () => {
		const noViewer = writeAppFolder({ name: 'no-viewer', hasViewer: false });
		expect(await failureOf({ appFolder: noViewer, outDirectory: join(folder, 'no-viewer-out') })).toEqual(new NoViewer({ viewerFile: join(noViewer, 'fe', 'view', 'main.tsx') }));
		const broken = writeAppFolder({ name: 'broken', viewer: 'const = 1;\n' });
		expect(await failureOf({ appFolder: broken, outDirectory: join(folder, 'broken-out') })).toBeInstanceOf(ViewerDoesNotBuild);
	});

	it('refuses an app that is not valid, and writes nothing', async () => {
		const appFolder = writeAppFolder({ name: 'one-agent-short', files: new Map([...sourcesOfApp()].filter(([path]) => path !== 'schema/agents/1/agent.json')) });
		const outDirectory = join(folder, 'one-agent-short-out');
		const failure = await failureOf({ appFolder, outDirectory });
		expect(failure).toBeInstanceOf(InvalidBuiltApp);
		expect(failure).toMatchObject({ appFolder, failure: { file: 'schema/agents/1/agent.json' } });
		expect(existsSync(outDirectory)).toBe(false);
	});

	it('refuses a folder it cannot read as files, such as one with a link in it', async () => {
		const appFolder = writeAppFolder({ name: 'linked' });
		symlinkSync(join(appFolder, 'manifest.json'), join(appFolder, 'schema', 'link.json'));
		const failure = await failureOf({ appFolder, outDirectory: join(folder, 'linked-out') });
		expect(failure).toEqual(new UnreadableDirectory({ path: join(appFolder, 'schema', 'link.json'), message: 'is neither a file nor a folder: an app is files' }));
	});
});

describe('builtAppInWords', () => {
	it('names the app and where it was written, then each file in order with its size, and how many there are', () => {
		const files = new Map([
			['schema/agents/10/agent.json', new Uint8Array(2048)],
			['manifest.json', new Uint8Array(12)],
			['schema/agents/2/agent.json', new Uint8Array(3 * 1024 * 1024)],
		]);
		expect(builtAppInWords({ appName: 'pick-up', files, outDirectory: join(folder, 'dist') })).toBe(
			[`pick-up built in ${join(folder, 'dist')}:`, '  manifest.json                12 B', '  schema/agents/2/agent.json   3.00 MB', '  schema/agents/10/agent.json  2.0 KB', '3 files, 3.00 MB'].join('\n'),
		);
	});
});

describe('messageOfBuildFailure', () => {
	const appFolder = join(folder, 'pick-up');

	it('says that an app with no manifest.json is not built, and where the layout is told', () => {
		expect(messageOfBuildFailure(new NoManifest({ manifestFile: join(appFolder, 'manifest.json') }))).toBe(
			`${join(appFolder, 'manifest.json')}: is missing: an app is built once its folder has its manifest.json, laid out as tomaton-app/README.md says`,
		);
	});

	it('says why a directory may not be written afresh', () => {
		const outDirectory = join(folder, 'out');
		expect(messageOfBuildFailure(new OutDirectoryRefused({ outDirectory, appFolder, reason: 'overlaps the app' }))).toBe(
			`${outDirectory}: cannot be written afresh, which would remove the app's own files: give a directory outside ${appFolder}, or none for its dist/`,
		);
		expect(messageOfBuildFailure(new OutDirectoryRefused({ outDirectory, appFolder, reason: 'not a directory' }))).toBe(`${outDirectory}: is not a directory`);
		expect(messageOfBuildFailure(new OutDirectoryRefused({ outDirectory, appFolder, reason: 'not an app' }))).toBe(
			`${outDirectory}: holds something that is not an app, which writing the app would remove: give another directory with --out`,
		);
	});

	it('says what of the folder cannot be read', () => {
		expect(messageOfBuildFailure(new UnreadableDirectory({ path: join(appFolder, 'schema'), message: 'is not a directory' }))).toBe(`${join(appFolder, 'schema')}: is not a directory`);
	});

	it('says that the app has no viewer, or that it does not build, with each error on a line of its own', () => {
		const viewerFile = join(appFolder, 'fe', 'view', 'main.tsx');
		expect(messageOfBuildFailure(new NoViewer({ viewerFile }))).toBe(`${viewerFile}: the app has no viewer (fe/view/main.tsx or main.ts)`);
		expect(messageOfBuildFailure(new ViewerDoesNotBuild({ viewerFile, errors: ['fe/view/main.tsx:1:6: Expected identifier', 'fe/view/main.tsx:2:1: Unexpected end'] }))).toBe(
			`${viewerFile}: the viewer does not build\n  fe/view/main.tsx:1:6: Expected identifier\n  fe/view/main.tsx:2:1: Unexpected end`,
		);
	});

	it('says that the app is not valid, with the file found wrong and why', () => {
		const failure = new InvalidApp({ file: 'schema/agents/1/agent.json', mistakes: [{ path: '', message: 'is missing' }] });
		expect(messageOfBuildFailure(new InvalidBuiltApp({ appFolder, failure }))).toBe(`${appFolder}: is not a valid app\nschema/agents/1/agent.json: is missing`);
	});
});
