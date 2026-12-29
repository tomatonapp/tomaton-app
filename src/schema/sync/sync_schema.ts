/** Validates the `schema/` of a sync app, out of the app's files: its tomatons, and each agent against `main.json`. */
import { Effect } from 'effect';
import { type AppFiles, readJson } from '../../app/app_files.ts';
import type { InvalidApp } from '../../app/failure.ts';
import type { Manifest } from '../../manifest/manifest.ts';
import { checkInitialContext } from './checks/initial_context.ts';
import { agentFilesOf, INIT_FILE, INITIAL_CONTEXT_FILE, MAIN_FILE } from './files/file_paths.ts';
import { checkLayout } from './files/layout.ts';
import { validateSyncAgent } from './sync_agent.ts';
import { checkInit, readMain } from './sync_tomatons.ts';

const readTomatonFiles = Effect.fn(function* (files: AppFiles) {
	return {
		main: yield* readJson({ files, file: MAIN_FILE }),
		init: yield* readJson({ files, file: INIT_FILE }),
		initialContext: yield* readJson({ files, file: INITIAL_CONTEXT_FILE }),
	};
});

const readAgentFiles = Effect.fn(function* ({ files, number }: { readonly files: AppFiles; readonly number: number }) {
	const { agent, initialContext } = agentFilesOf(number);
	return { agent: yield* readJson({ files, file: agent }), initialContext: yield* readJson({ files, file: initialContext }) };
});

/** Fails with what is wrong in the first file of `schema/` found wrong. Every file is read before what is in any is checked. */
export const validateSyncSchema = Effect.fn(function* ({ files, manifest: { agentCount } }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.fn.Return<void, InvalidApp> {
	yield* checkLayout({ files, agentCount });
	const given = yield* readTomatonFiles(files);
	const givenAgents = yield* Effect.forEach(Array.from({ length: agentCount }), (_, number) => readAgentFiles({ files, number }));
	const main = yield* readMain(given.main);
	yield* checkInit({ given: given.init, main });
	yield* checkInitialContext({ file: INITIAL_CONTEXT_FILE, definition: main, given: given.initialContext });
	yield* Effect.forEach(givenAgents, (givenAgent, number) => validateSyncAgent({ ...givenAgent, main, number }), { discard: true });
});
