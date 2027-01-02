import { Effect } from 'effect';
import { type AppFiles, readJson } from '../../../app/app_files.ts';
import type { InvalidApp } from '../../../app/failure.ts';
import { agentFilesOf, INIT_FILE } from '../files/file_paths.ts';
import { type ConfigField, configFieldsOf } from './config_fields.ts';

/** The fields of every `Config` of an app. */
export interface ConfigFieldsOfApp {
	readonly config: ReadonlyArray<ConfigField>;
	/** Each agent's, in the order of their numbers. */
	readonly agentConfigs: ReadonlyArray<ReadonlyArray<ConfigField>>;
}

const readFieldsIn = ({ files, file }: { readonly files: AppFiles; readonly file: string }): Effect.Effect<ReadonlyArray<ConfigField>, InvalidApp> =>
	readJson({ files, file }).pipe(Effect.map(configFieldsOf));

/** Gives the fields of each `Config` of an app whose `schema/` was validated. */
export const readConfigFields = Effect.fn(function* ({ files, agentCount }: { readonly files: AppFiles; readonly agentCount: number }): Effect.fn.Return<ConfigFieldsOfApp, InvalidApp> {
	return {
		config: yield* readFieldsIn({ files, file: INIT_FILE }),
		agentConfigs: yield* Effect.forEach(Array.from({ length: agentCount }), (_, number) => readFieldsIn({ files, file: agentFilesOf(number).init })),
	};
});
