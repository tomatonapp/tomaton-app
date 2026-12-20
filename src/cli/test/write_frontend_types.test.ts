/** `tomaton-app-types`, run as a program on directories this test writes. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { readFrontendTypes } from '../../frame/frontend_types.ts';
import { changedApp, validApp } from '../../test/test_app.ts';

const program = fileURLToPath(new URL('../write_frontend_types.ts', import.meta.url));
const USAGE = 'usage: tomaton-app-types <dir> <out file>';
const folder = mkdtempSync(join(tmpdir(), 'tomaton-app-types-'));
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

/** Writes `files` into a new directory of `folder` named `name`. */
const writeDirectory = ({ name, files }: { readonly name: string; readonly files: ReadonlyMap<string, Uint8Array> }): void => {
	for (const [path, bytes] of files) {
		mkdirSync(dirname(join(folder, name, path)), { recursive: true });
		writeFileSync(join(folder, name, path), bytes);
	}
};

/** Runs the program with `words`, typed in `folder`, as `npm run` does, and gives what it printed and how it ended. */
const run = (words: ReadonlyArray<string>) => {
	const ran = spawnSync(process.execPath, [program, ...words], { encoding: 'utf8', env: { ...process.env, INIT_CWD: folder } });
	return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr };
};

writeDirectory({ name: 'valid', files: validApp() });
writeDirectory({ name: 'no-tomaton', files: changedApp({ 'schema/tomaton.json': undefined }) });

describe('tomaton-app-types', () => {
	it("writes the frontend types of the app in a folder to the file given, both from where the command was typed, says so, and ends with 0", () => {
		expect(run(['valid', 'messages.ts'])).toEqual({ status: 0, stdout: 'wrote messages.ts\n', stderr: '' });
		expect(readFileSync(join(folder, 'messages.ts'), 'utf8')).toBe(Effect.runSync(readFrontendTypes(validApp())));
	});

	it('says why a folder that is not a valid app has no types, and ends with 1', () => {
		const ran = run(['no-tomaton', 'other.ts']);
		expect(ran.status).toBe(1);
		expect(ran.stderr).toMatch(/^no-tomaton: invalid\n/u);
	});

	it.each([[[]], [['valid']], [['valid', 'messages.ts', 'more.ts']]])('refuses %j with the usage, and ends with 2', (words) => {
		expect(run(words)).toEqual({ status: 2, stdout: '', stderr: `${USAGE}\n` });
	});
});
