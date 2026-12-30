/** The JSON of the files of an app's `schema/`, read before what is in any is checked. */
import { Effect } from 'effect';
import { type AppFiles, readJson } from '../../../app/app_files.ts';
import type { InvalidApp } from '../../../app/failure.ts';
import { agentFilesOf, INIT_FILE, INITIAL_CONTEXT_FILE, MAIN_FILE } from './file_paths.ts';

/** What the two files of an agent hold. */
interface GivenAgent {
	readonly agent: unknown;
	readonly initialContext: unknown;
}

interface GivenSchema {
	readonly main: unknown;
	readonly init: unknown;
	readonly initialContext: unknown;
	/** Each agent, by its number. */
	readonly agents: ReadonlyArray<GivenAgent>;
}

const readAgentFiles = Effect.fn(function* ({ files, number }: { readonly files: AppFiles; readonly number: number }): Effect.fn.Return<GivenAgent, InvalidApp> {
	const { agent, initialContext } = agentFilesOf(number);
	return { agent: yield* readJson({ files, file: agent }), initialContext: yield* readJson({ files, file: initialContext }) };
});

/** Gives the JSON of every file of `schema/`, of an app with `agentCount` agents, and refuses the first that cannot be read. */
export const readSchemaFiles = Effect.fn(function* ({ files, agentCount }: { readonly files: AppFiles; readonly agentCount: number }): Effect.fn.Return<GivenSchema, InvalidApp> {
	return {
		main: yield* readJson({ files, file: MAIN_FILE }),
		init: yield* readJson({ files, file: INIT_FILE }),
		initialContext: yield* readJson({ files, file: INITIAL_CONTEXT_FILE }),
		agents: yield* Effect.forEach(Array.from({ length: agentCount }), (_, number) => readAgentFiles({ files, number })),
	};
});
