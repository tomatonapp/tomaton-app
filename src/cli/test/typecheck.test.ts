/** `tomaton-app-typecheck`, run as a program in a folder this test writes, with apps filed under its `tomaton-apps/` and `example-apps/`. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const program = fileURLToPath(new URL('../typecheck.ts', import.meta.url));
const USAGE = 'usage: tomaton-app-typecheck [<app name or folder>...]';
/** TypeScript takes several seconds to start, once for each folder. */
const TYPECHECK_TIMEOUT_MS = 60_000;

/** The folder the program runs in, with the apps under its `tomaton-apps/` and `example-apps/`, as at the root of a clone of the devkit. */
const root = mkdtempSync(join(tmpdir(), 'tomaton-app-typecheck-'));
afterAll(() => {
	rmSync(root, { recursive: true, force: true });
});

/** A `tsconfig.json` that checks the folder's own `.ts` files and needs nothing installed. */
const TSCONFIG = JSON.stringify({ compilerOptions: { strict: true, noEmit: true, target: 'es2022', lib: ['es2022'], types: [] }, include: ['*.ts'] });

/** Writes an app's folder at `path` under `root`, whose one source file is `source`, with a `tsconfig.json` when `hasTsconfig`; gives its path. */
const writeAppFolder = ({ path, source, hasTsconfig = true }: { readonly path: string; readonly source: string; readonly hasTsconfig?: boolean }): string => {
	const appFolder = join(root, path);
	mkdirSync(join(appFolder, 'schema'), { recursive: true });
	writeFileSync(join(appFolder, 'schema', 'tomaton.json'), '{}');
	writeFileSync(join(appFolder, 'source.ts'), source);
	if (hasTsconfig) {
		writeFileSync(join(appFolder, 'tsconfig.json'), TSCONFIG);
	}
	return appFolder;
};

writeAppFolder({ path: 'tomaton-apps/2026/01/sound', source: 'export const count: number = 3;\n' });
writeAppFolder({ path: 'tomaton-apps/2026/02/wrong', source: "export const count: number = 'three';\n" });
writeAppFolder({ path: 'tomaton-apps/2026/03/unchecked', source: "export const count: number = 'three';\n", hasTsconfig: false });
writeAppFolder({ path: 'example-apps/example-wrong', source: "export const count: number = 'three';\n" });
writeAppFolder({ path: 'example-apps/example-sound', source: 'export const count: number = 3;\n' });
const apart = writeAppFolder({ path: 'elsewhere/apart', source: 'export const count: number = 3;\n' });

/** Runs the program in `root` with `words`, as `npm run` does from there, and gives how it ended and what it printed. */
const run = (words: ReadonlyArray<string>) => {
	const ran = spawnSync(process.execPath, [program, ...words], { cwd: root, encoding: 'utf8', env: { ...process.env, INIT_CWD: root } });
	return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr };
};

describe('tomaton-app-typecheck', () => {
	it("checks every folder under tomaton-apps/ and example-apps/ that has a tsconfig.json, prints TypeScript's errors, says which failed, and ends with 1", () => {
		const ran = run([]);
		expect(ran.status).toBe(1);
		expect(ran.stdout).toContain("source.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'.");
		expect(ran.stderr).toBe('tomaton-apps/2026/02/wrong: type-check failed\nexample-apps/example-wrong: type-check failed\n');
	}, TYPECHECK_TIMEOUT_MS);

	it('checks the apps given alone, by their names or their folders, in either folder, and ends with 0 when they pass', () => {
		expect(run(['sound', 'example-sound', apart])).toEqual({ status: 0, stdout: '', stderr: '' });
	}, TYPECHECK_TIMEOUT_MS);

	it('says when an app given cannot be found or has no tsconfig.json, and ends with 1', () => {
		expect(run(['nothing-here'])).toEqual({ status: 1, stdout: '', stderr: 'there is no app called "nothing-here"\n' });
		expect(run(['unchecked'])).toEqual({ status: 1, stdout: '', stderr: 'tomaton-apps/2026/03/unchecked: has no tsconfig.json to be type-checked with\n' });
	});

	it('refuses an option with the usage, and ends with 2', () => {
		expect(run(['sound', '--watch'])).toEqual({ status: 2, stdout: '', stderr: `there is no option --watch\n${USAGE}\n` });
	});
});
