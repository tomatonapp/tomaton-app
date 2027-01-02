/** Validates the `schema/` of an async app, out of the app's files: its tomatons, and each agent against `main.json`. */
import { Effect } from 'effect';
import type { AppFiles } from '../../app/app_files.ts';
import type { InvalidApp } from '../../app/failure.ts';
import type { Manifest } from '../../manifest/manifest.ts';
import { checkDefaultConfig } from '../shared/checks/default_config.ts';
import { checkInitialContext } from '../shared/checks/initial_context.ts';
import { DEFAULT_CONFIG_FILE, INITIAL_CONTEXT_FILE } from '../shared/files/file_paths.ts';
import { checkLayout } from '../shared/files/layout.ts';
import { readSchemaFiles } from '../shared/files/schema_files.ts';
import { validateAsyncAgent } from './async_agent.ts';
import { checkAsyncInit, readAsyncMain } from './async_tomatons.ts';

/** Fails with what is wrong in the first file of `schema/` found wrong. Every file is read before what is in any is checked. */
export const validateAsyncSchema = Effect.fn(function* ({ files, manifest: { agentCount } }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.fn.Return<void, InvalidApp> {
	yield* checkLayout({ files, agentCount });
	const given = yield* readSchemaFiles({ files, agentCount });
	const main = yield* readAsyncMain(given.main);
	yield* checkAsyncInit({ given: given.init, main });
	yield* checkInitialContext({ file: INITIAL_CONTEXT_FILE, definition: main, given: given.initialContext });
	yield* checkDefaultConfig({ file: DEFAULT_CONFIG_FILE, init: given.init, given: given.defaultConfig });
	yield* Effect.forEach(given.agents, (givenAgent, number) => validateAsyncAgent({ ...givenAgent, main, number }), { discard: true });
});
