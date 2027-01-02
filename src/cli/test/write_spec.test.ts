/** It is run as a program, in a copy of the package, so that the files of `spec/`, which the tests of `src/spec/` hold to the code, are left as they are. */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { makeAgentInitSpec } from '../../spec/agent_init_spec.ts';
import { makeDisplayStringsSpec, makeManifestSpec } from '../../spec/app_spec.ts';
import { makeAsyncAgentSpec, makeAsyncInitSpec, makeAsyncMainSpec } from '../../spec/async_spec.ts';
import { makeSyncAgentSpec, makeSyncInitSpec, makeSyncMainSpec } from '../../spec/sync_spec.ts';

const PACKAGE = fileURLToPath(new URL('../../../', import.meta.url));

/** The `node_modules` the package's imports are found in: the repository's where the package is a workspace, and its own where it is installed alone. */
const NODE_MODULES = fileURLToPath(new URL('..', import.meta.resolve('effect/package.json')));

let folder: string;
beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), 'tomaton-app-spec-'));
	for (const name of ['package.json', 'src']) {
		cpSync(join(PACKAGE, name), join(folder, name), { recursive: true });
	}
	symlinkSync(NODE_MODULES, join(folder, 'node_modules'));
});
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

it('writes the spec of each file, and makes the folder', () => {
	const { status, stderr } = spawnSync(process.execPath, [join(folder, 'src/cli/write_spec.ts')], { encoding: 'utf8' });
	expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
	const read = (name: string): unknown => JSON.parse(readFileSync(join(folder, 'spec', name), 'utf8'));
	expect(read('manifest.schema.json')).toEqual(makeManifestSpec());
	expect(read('display-strings.schema.json')).toEqual(makeDisplayStringsSpec());
	expect(read('agent-init.schema.json')).toEqual(makeAgentInitSpec());
	expect(read('sync-init.schema.json')).toEqual(makeSyncInitSpec());
	expect(read('sync-main.schema.json')).toEqual(makeSyncMainSpec());
	expect(read('sync-agent.schema.json')).toEqual(makeSyncAgentSpec());
	expect(read('async-init.schema.json')).toEqual(makeAsyncInitSpec());
	expect(read('async-main.schema.json')).toEqual(makeAsyncMainSpec());
	expect(read('async-agent.schema.json')).toEqual(makeAsyncAgentSpec());
});
