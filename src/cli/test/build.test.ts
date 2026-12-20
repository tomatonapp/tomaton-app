/** `tomaton-app-build`, run as a program in a folder this test writes, with apps filed under its `tomaton-apps/` and `example-apps/`. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { validApp } from '../../test/test_app.ts';

const program = fileURLToPath(new URL('../build.ts', import.meta.url));
const USAGE = 'usage: tomaton-app-build <app name or folder> [--out <dir>]';

/** The folder the program runs in, with the apps under its `tomaton-apps/` and `example-apps/`, as at the root of a clone of the devkit. */
const root = mkdtempSync(join(tmpdir(), 'tomaton-app-build-command-'));
afterAll(() => {
	rmSync(root, { recursive: true, force: true });
});

/** Writes an app's folder at `path` under `root`: Pick Up's small app with no frontend built, and a viewer; gives its path. */
const writeAppFolder = (path: string): string => {
	const appFolder = join(root, path);
	const files = new Map([...validApp()].filter(([file]) => !file.startsWith('frontend/')));
	files.set('fe/view/main.ts', new TextEncoder().encode('document.title = "Pick Up";\n'));
	for (const [file, bytes] of files) {
		mkdirSync(dirname(join(appFolder, file)), { recursive: true });
		writeFileSync(join(appFolder, file), bytes);
	}
	return appFolder;
};

const filed = writeAppFolder('tomaton-apps/2026/01/pick-up');
const example = writeAppFolder('example-apps/pick-up-example');
const keptElsewhere = writeAppFolder('elsewhere/kept-apart');
writeAppFolder('tomaton-apps/2026/02/twin');
writeAppFolder('tomaton-apps/2026/03/twin');
writeAppFolder('tomaton-apps/pair');
writeAppFolder('example-apps/pair');

/** Runs the program in `root` with `words`, typed in `typedIn`, as `npm run` does, and gives how it ended and what it printed. */
const run = ({ words, typedIn = root }: { readonly words: ReadonlyArray<string>; readonly typedIn?: string }) => {
	const ran = spawnSync(process.execPath, [program, ...words], { cwd: root, encoding: 'utf8', env: { ...process.env, INIT_CWD: typedIn } });
	return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr };
};

describe('tomaton-app-build', () => {
	it("writes an app found by its name to its dist/, saying where, from the folder it runs in, and each file, and ends with 0", () => {
		const ran = run({ words: ['pick-up'] });
		expect([ran.status, ran.stderr]).toEqual([0, '']);
		expect(ran.stdout).toMatch(/^pick-up built in tomaton-apps\/2026\/01\/pick-up\/dist:\n {2}frontend\/script\.js +\d/u);
		expect(ran.stdout).toMatch(/\n16 files, [\d.]+ K?B\n$/u);
		expect(existsSync(join(filed, 'dist', 'frontend', 'script.js'))).toBe(true);
	});

	it('writes an app found by its name under example-apps/ to its dist/', () => {
		const ran = run({ words: ['pick-up-example'] });
		expect([ran.status, ran.stderr]).toEqual([0, '']);
		expect(ran.stdout).toMatch(/^pick-up-example built in example-apps\/pick-up-example\/dist:\n/u);
		expect(existsSync(join(example, 'dist', 'manifest.json'))).toBe(true);
	});

	it('writes an app given by its folder, from where the command was typed, to a directory --out names from there too', () => {
		const ran = run({ words: ['kept-apart', '--out', '../written'], typedIn: join(root, 'elsewhere') });
		expect([ran.status, ran.stderr]).toEqual([0, '']);
		expect(ran.stdout).toMatch(/^kept-apart built in written:\n/u);
		expect(existsSync(join(root, 'written', 'manifest.json'))).toBe(true);
		expect(existsSync(join(keptElsewhere, 'dist'))).toBe(false);
	});

	it('says there is no app of a name, or several, in one of the two folders or across them, and ends with 1', () => {
		expect(run({ words: ['nothing-here'] })).toEqual({ status: 1, stdout: '', stderr: 'there is no app called "nothing-here"\n' });
		const several = run({ words: ['twin'] });
		expect([several.status, several.stderr.split('\n')[0]]).toEqual([1, 'several apps are called "twin":']);
		expect(run({ words: ['pair'] })).toEqual({ status: 1, stdout: '', stderr: 'several apps are called "pair":\n  tomaton-apps/pair\n  example-apps/pair\n' });
	});

	it('says why an app is not built, and ends with 1', () => {
		const ran = run({ words: ['pick-up', '--out', 'tomaton-apps'] });
		expect(ran).toEqual({ status: 1, stdout: '', stderr: "tomaton-apps: cannot be written afresh, which would remove the app's own files: give a directory outside tomaton-apps/2026/01/pick-up, or none for its dist/\n" });
	});

	it.each([
		[[], 'give the name of an app, or its folder'],
		[['pick-up', 'twin'], 'give one app, not also "twin"'],
		[['pick-up', '--out'], '--out needs the name of a directory'],
		[['pick-up', '--out', '--soon'], '--out needs the name of a directory'],
		[['pick-up', '--watch'], 'there is no option --watch'],
	])('refuses %j with why and the usage, and ends with 2', (words, reason) => {
		expect(run({ words })).toEqual({ status: 2, stdout: '', stderr: `${reason}\n${USAGE}\n` });
	});
});
