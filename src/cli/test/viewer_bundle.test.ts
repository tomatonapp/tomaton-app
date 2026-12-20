/** An app's viewer found in its folder and bundled, on viewers this test writes in a folder of its own. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bundleViewer, NoViewer, nodeConditionsOf, requireViewerOf, ViewerDoesNotBuild, type ViewerBundle } from '../viewer_bundle.ts';

const folder = mkdtempSync(join(tmpdir(), 'tomaton-app-viewer-'));
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

/** Writes `files`, each by its path from the app's folder, into a new app's folder named `name`, and gives its path. */
const writeAppFolder = ({ name, files }: { readonly name: string; readonly files: Readonly<Record<string, string>> }): string => {
	const appFolder = join(folder, name);
	mkdirSync(appFolder, { recursive: true });
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(appFolder, path)), { recursive: true });
		writeFileSync(join(appFolder, path), text);
	}
	return appFolder;
};

describe('requireViewerOf', () => {
	it('gives fe/view/main.tsx, before fe/view/main.ts', () => {
		const appFolder = writeAppFolder({ name: 'both', files: { 'fe/view/main.tsx': '', 'fe/view/main.ts': '' } });
		expect(Effect.runSync(requireViewerOf(appFolder))).toEqual({ appFolder, viewerFile: join(appFolder, 'fe', 'view', 'main.tsx') });
	});

	it('gives fe/view/main.ts when there is no main.tsx', () => {
		const appFolder = writeAppFolder({ name: 'plain', files: { 'fe/view/main.ts': '' } });
		expect(Effect.runSync(requireViewerOf(appFolder)).viewerFile).toBe(join(appFolder, 'fe', 'view', 'main.ts'));
	});

	it('fails for a folder with neither, naming the first', () => {
		const appFolder = writeAppFolder({ name: 'none', files: { 'fe/view/index.ts': '' } });
		expect(Effect.runSync(Effect.flip(requireViewerOf(appFolder)))).toEqual(new NoViewer({ viewerFile: join(appFolder, 'fe', 'view', 'main.tsx') }));
	});
});

describe('bundleViewer', () => {
	const appFolder = writeAppFolder({
		name: 'bundled',
		files: {
			'fe/view/main.ts': [
				"import './look.css';",
				"import picture from '../asset/dot.svg';",
				"import words from '../asset/words.txt' with { type: 'text' };",
				'function drawTheStage(): void {',
				'\tdocument.body.dataset.picture = picture;',
				'\tdocument.body.textContent = `${words} ${process.env.NODE_ENV}`;',
				'}',
				'drawTheStage();',
			].join('\n'),
			'fe/view/look.css': 'body {\n\tmargin: 0;\n}\n',
			'fe/asset/dot.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
			'fe/asset/words.txt': 'a stage of its own',
		},
	});
	let bundle: ViewerBundle;
	beforeAll(async () => {
		bundle = await Effect.runPromise(bundleViewer({ appFolder, viewerFile: join(appFolder, 'fe', 'view', 'main.ts') }));
	});

	it('gives one script, with the pictures it imports inside as data: URLs and a text it imports as text', () => {
		const { script } = bundle;
		expect(script).toContain('data:image/svg+xml');
		expect(script).toContain('a stage of its own');
	});

	it('builds the libraries for production, and keeps the names of functions, minified', () => {
		const { script } = bundle;
		expect(script).toContain('production');
		expect(script).not.toContain('process.env');
		expect(script).toContain('drawTheStage');
		expect(script).not.toContain('\tdocument');
	});

	it('gives the styles it imports apart', () => {
		expect(bundle.styles).toContain('margin:0');
	});

	it('gives no styles when it imports none', async () => {
		const plainFolder = writeAppFolder({ name: 'unstyled', files: { 'fe/view/main.ts': 'document.title = "plain";\n' } });
		expect((await Effect.runPromise(bundleViewer({ appFolder: plainFolder, viewerFile: join(plainFolder, 'fe', 'view', 'main.ts') }))).styles).toBe('');
	});

	it("fails when it does not build, with esbuild's errors, each with its place from the app's folder", async () => {
		const brokenFolder = writeAppFolder({ name: 'broken', files: { 'fe/view/main.ts': "import { missing } from './nowhere.ts';\nconst = missing;\n" } });
		const viewerFile = join(brokenFolder, 'fe', 'view', 'main.ts');
		const failure = await Effect.runPromise(Effect.flip(bundleViewer({ appFolder: brokenFolder, viewerFile })));
		expect(failure).toBeInstanceOf(ViewerDoesNotBuild);
		expect(failure.viewerFile).toBe(viewerFile);
		expect(failure.errors.length).toBeGreaterThan(0);
		expect(failure.errors.every((line) => line.startsWith('fe/view/main.ts:'))).toBe(true);
	});

	it('bundles a package from the files its `exports` give for the conditions Node was started with, and from its default without them', async () => {
		const packageFiles = {
			'node_modules/conditioned/package.json': JSON.stringify({ name: 'conditioned', type: 'module', exports: { 'a-condition-of-the-test': './chosen.js', default: './otherwise.js' } }),
			'node_modules/conditioned/chosen.js': "export const word = 'chosen';\n",
			'node_modules/conditioned/otherwise.js': "export const word = 'otherwise';\n",
			'fe/view/main.ts': "import { word } from 'conditioned';\ndocument.title = word;\n",
		};
		const conditionedFolder = writeAppFolder({ name: 'conditioned', files: packageFiles });
		const viewer = { appFolder: conditionedFolder, viewerFile: join(conditionedFolder, 'fe', 'view', 'main.ts') };
		const nodeOptions = process.env.NODE_OPTIONS;
		try {
			process.env.NODE_OPTIONS = '--conditions=a-condition-of-the-test';
			expect((await Effect.runPromise(bundleViewer(viewer))).script).toContain('chosen');
			process.env.NODE_OPTIONS = '';
			expect((await Effect.runPromise(bundleViewer(viewer))).script).toContain('otherwise');
		} finally {
			process.env.NODE_OPTIONS = nodeOptions;
		}
	});
});

describe('nodeConditionsOf', () => {
	it('gives each condition of `--conditions` and `-C`, written with `=` or with a space, from NODE_OPTIONS and from the command line', () => {
		expect(nodeConditionsOf({ execArgv: ['-C', 'third', '--no-warnings'], nodeOptions: '--conditions=first --max-old-space-size=4096 -C second' })).toEqual(['first', 'second', 'third']);
	});

	it('gives none when Node was started with none', () => {
		expect(nodeConditionsOf({ execArgv: [], nodeOptions: undefined })).toEqual([]);
		expect(nodeConditionsOf({ execArgv: ['--no-warnings'], nodeOptions: '--max-old-space-size=4096' })).toEqual([]);
	});
});
