/** The command, run as a program on folders this test writes. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { bytesOf, exampleApp } from '../../schema/sync/test/making.ts';
import { writeDirectory } from './writing.ts';

const PROGRAM = fileURLToPath(new URL('../validate.ts', import.meta.url));

let folder: string;
beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), 'tomaton-app-validate-'));
	writeDirectory({ directory: join(folder, 'valid'), files: exampleApp() });
	writeDirectory({ directory: join(folder, 'no-init'), files: exampleApp({ 'schema/init.json': undefined }) });
	writeDirectory({ directory: join(folder, 'too-large'), files: exampleApp({ 'frontend/styles.css': new Uint8Array(10 * 1024 * 1024) }) });
	writeDirectory({ directory: join(folder, 'no-parts'), files: exampleApp({ 'schema/agents/0/agent.json': bytesOf('{ "$defs": {}, "context": {}, "input": {} }') }) });
});
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

/** Runs the program with `words`, typed in `folder`, as `npm run` does. */
const run = (words: ReadonlyArray<string>) => {
	const { status, stdout, stderr } = spawnSync(process.execPath, [PROGRAM, ...words], { encoding: 'utf8', env: { ...process.env, INIT_CWD: folder } });
	return { status, stdout, stderr };
};

it('says an app is valid, and ends with 0', () => {
	expect(run(['valid'])).toEqual({ status: 0, stdout: 'valid: valid\n', stderr: '' });
});

it('says the file found wrong and each mistake with its place, checks every folder, and ends with 1', () => {
	expect(run(['no-init', 'valid', 'no-parts'])).toEqual({
		status: 1,
		stdout: 'valid: valid\n',
		stderr: [
			'no-init: invalid',
			'schema/init.json: is missing: schema/ holds main.json, init.json, initial-context.json, default-config.json, and agents/<n>/ with agent.json, init.json, initial-context.json and default-config.json for the 1 agent the manifest counts, numbered 0',
			'no-parts: invalid',
			'schema/agents/0/agent.json:',
			'  states: Missing key',
			'  extractors: Missing key',
			'',
		].join('\n'),
	});
});

it('says what is wrong with the app as a whole', () => {
	expect(run(['too-large']).stderr).toMatch(/^too-large: invalid\nthe app: takes \d+ bytes unfolded, and may take at most 10 MB\n$/);
});

it('says a folder it cannot read, and ends with 1', () => {
	const { status, stderr } = run(['nowhere']);
	expect(status).toBe(1);
	expect(stderr).toMatch(/^nowhere: cannot be read \(.*nowhere: .+\)\n$/);
});

it('says how it is used when it is given nothing, and ends with 2', () => {
	expect(run([])).toEqual({ status: 2, stdout: '', stderr: 'usage: npm run validate -- <app dir>...\n' });
});
