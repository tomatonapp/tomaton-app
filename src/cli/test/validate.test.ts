/** `tomaton-app-validate`, run as a program on directories this test writes. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { bytesOf, changedApp, validApp } from '../../test/test_app.ts';

const program = fileURLToPath(new URL('../validate.ts', import.meta.url));
const folder = mkdtempSync(join(tmpdir(), 'tomaton-app-validate-'));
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

/** Runs the program from `folder` with `words`, as `npm run` does, and gives what it printed and how it ended. */
const run = (words: ReadonlyArray<string>) => {
	const ran = spawnSync(process.execPath, [program, ...words], { encoding: 'utf8', env: { ...process.env, INIT_CWD: folder } });
	return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr };
};

const valid = writeDirectory({ name: 'valid', files: validApp() });
writeDirectory({ name: 'one-agent-short', files: changedApp({ 'schema/agents/1.json': undefined }) });
writeDirectory({ name: 'misplaced', files: changedApp({ 'metadata/description.md': bytesOf('# Rules\n') }) });

describe('tomaton-app-validate', () => {
	it('says a valid app is valid, with what it holds, and ends with 0', () => {
		expect(run([valid])).toEqual({ status: 0, stdout: `${valid}: valid, 2 agents, 3 locales (en-GB, en-US, ja-JP) in 2 locale directories (en, ja)\n`, stderr: '' });
	});

	it('reads a directory from where the command was typed', () => {
		expect(run(['valid']).stdout).toBe('valid: valid, 2 agents, 3 locales (en-GB, en-US, ja-JP) in 2 locale directories (en, ja)\n');
	});

	it('says which file of an app is wrong and why, and ends with 1', () => {
		expect(run(['one-agent-short'])).toEqual({ status: 1, stdout: '', stderr: 'one-agent-short: invalid\nschema/agents/1.json: is missing: the manifest counts 2 agents, numbered 0 to 1\n' });
		expect(run(['misplaced']).stderr).toMatch(/^misplaced: invalid\nmetadata\/description\.md: has no place in an app: metadata\/ holds /);
	});

	it('checks every directory it is given, and ends with 1 when any is invalid', () => {
		const ran = run(['valid', 'one-agent-short']);
		expect(ran.status).toBe(1);
		expect(ran.stdout).toContain('valid: valid');
		expect(ran.stderr).toContain('one-agent-short: invalid');
	});

	it('says a directory it cannot read, and ends with 1', () => {
		const ran = run(['nowhere']);
		expect(ran.status).toBe(1);
		expect(ran.stderr).toMatch(/^nowhere: cannot be read \(.*nowhere: .+\)\n$/);
	});

	it('says how it is used when given nothing, and ends with 2', () => {
		expect(run([])).toEqual({ status: 2, stdout: '', stderr: 'usage: tomaton-app-validate <dir>...\n' });
	});
});
