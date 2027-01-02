/** Which files the `schema/` of an app holds, by how many agents the manifest counts. What is outside `schema/` is passed over. */
import { Effect } from 'effect';
import type { AppFiles } from '../../../app/app_files.ts';
import { type InvalidApp, invalidFile } from '../../../app/failure.ts';
import { agentFilesOf, DEFAULT_CONFIG_FILE, INIT_FILE, INITIAL_CONTEXT_FILE, MAIN_FILE } from './file_paths.ts';

const SCHEMA_FOLDER = 'schema/';

/** The files `schema/` holds, all of them and no other, in the order they are told as missing. */
const schemaFilesOf = (agentCount: number): ReadonlyArray<string> => [
	MAIN_FILE,
	INIT_FILE,
	INITIAL_CONTEXT_FILE,
	DEFAULT_CONFIG_FILE,
	...Array.from({ length: agentCount }, (_, number) => Object.values(agentFilesOf(number))).flat(),
];

/** Those files in words, for a message. */
const schemaFilesInWords = (agentCount: number): string => {
	const agents = agentCount === 1 ? 'the 1 agent the manifest counts, numbered 0' : `each of the ${agentCount} agents the manifest counts, numbered 0 to ${agentCount - 1}`;
	return `schema/ holds main.json, init.json, initial-context.json, default-config.json, and agents/<n>/ with agent.json, init.json, initial-context.json and default-config.json for ${agents}`;
};

interface FilesAndAgentCount {
	readonly files: AppFiles;
	/** How many agents the manifest counts. */
	readonly agentCount: number;
}

/** Refuses a file under `schema/` that is none of those it holds. */
const refuseMisplacedFiles = ({ files, agentCount }: FilesAndAgentCount): Effect.Effect<void, InvalidApp> => {
	const schemaFiles = schemaFilesOf(agentCount);
	const misplaced = [...files.keys()].sort().find((file) => file.startsWith(SCHEMA_FOLDER) && !schemaFiles.includes(file));
	return misplaced === undefined ? Effect.void : invalidFile({ file: misplaced, message: `has no place in an app: ${schemaFilesInWords(agentCount)}` });
};

/** Refuses an app that lacks a file `schema/` holds. */
const refuseMissingFiles = ({ files, agentCount }: FilesAndAgentCount): Effect.Effect<void, InvalidApp> => {
	const missing = schemaFilesOf(agentCount).find((file) => !files.has(file));
	return missing === undefined ? Effect.void : invalidFile({ file: missing, message: `is missing: ${schemaFilesInWords(agentCount)}` });
};

/** Refuses an app whose `schema/` lacks a file or holds another. */
export const checkLayout = Effect.fn(function* ({ files, agentCount }: FilesAndAgentCount): Effect.fn.Return<void, InvalidApp> {
	yield* refuseMisplacedFiles({ files, agentCount });
	yield* refuseMissingFiles({ files, agentCount });
});
