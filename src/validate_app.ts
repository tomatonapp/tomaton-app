import { Effect } from 'effect';
import type { AppFiles } from './app/app_files.ts';
import type { InvalidApp } from './app/failure.ts';
import { checkFrontend } from './frontend/frontend.ts';
import { checkLayout } from './app/layout.ts';
import { type Manifest, readManifest } from './manifest/manifest.ts';
import { checkMetadata } from './metadata/metadata.ts';
import { validateAsyncSchema } from './schema/async/async_schema.ts';
import { readConfigFields } from './schema/shared/config/read_config_fields.ts';
import { validateSyncSchema } from './schema/sync/sync_schema.ts';

/** The check of `schema/` for each type of app. */
const SCHEMA_VALIDATORS: Readonly<Record<Manifest['type'], (app: { readonly files: AppFiles; readonly manifest: Manifest }) => Effect.Effect<void, InvalidApp>>> = {
	sync: validateSyncSchema,
	async: validateAsyncSchema,
};

/** Refuses an app whose `manifest.json` or `schema/` is wrong, and passes over its other files, so that its rules may be written and tried before its words and its frontend. */
export const validateAppSchema: (files: AppFiles) => Effect.Effect<void, InvalidApp> = Effect.fn(function* (files) {
	const manifest = yield* readManifest(files);
	yield* SCHEMA_VALIDATORS[manifest.type]({ files, manifest });
});

/** Takes the files of a valid app, and fails with what is wrong in the first file found wrong otherwise. */
export const validateApp: (files: AppFiles) => Effect.Effect<void, InvalidApp> = Effect.fn(function* (files) {
	yield* checkLayout(files);
	const manifest = yield* readManifest(files);
	yield* SCHEMA_VALIDATORS[manifest.type]({ files, manifest });
	const configFields = yield* readConfigFields({ files, agentCount: manifest.agentCount });
	yield* checkMetadata({ files, manifest, configFields });
	yield* checkFrontend(files);
});
