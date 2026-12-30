/**
 * The generator: the TypeScript file an app's frontend is written against,
 * the messages between the frame and the site with the app's own types filled
 * in, so that the compiler checks what the frame reads and sends. Which
 * messages there are depends on the app's type.
 *
 * The file is `type` declarations and nothing else, so nothing of it is left
 * once the frontend is built: no code of ours runs in the frame. The
 * messages are a public contract: a published app keeps speaking the
 * version its types were generated for.
 */
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { type AppFiles, readJson } from '../app/app_files.ts';
import type { InvalidApp } from '../app/failure.ts';
import { type Manifest, readManifest } from '../manifest/manifest.ts';
import { appStringsFileOf, readDefaultAppStrings } from '../metadata/locale_directory/app_strings.ts';
import { readAsyncMain } from '../schema/async/async_tomatons.ts';
import { MAIN_FILE } from '../schema/shared/files/file_paths.ts';
import { readMain } from '../schema/sync/sync_tomatons.ts';
import { asyncFrontendTypesOf } from './async_frontend_types.ts';
import type { TypeSources } from './shared_frontend_types.ts';
import { syncFrontendTypesOf } from './sync_frontend_types.ts';

export { MESSAGES_VERSION } from './shared_frontend_types.ts';

/** How the file of each type of app is made: what reads its `main.json`, and what writes the text. */
const GENERATORS: Readonly<Record<Manifest['type'], {
	readonly readMainOfType: (given: unknown) => Effect.Effect<TomatonDefinition, InvalidApp>;
	readonly frontendTypesOf: (sources: TypeSources) => string;
}>> = {
	sync: { readMainOfType: readMain, frontendTypesOf: syncFrontendTypesOf },
	async: { readMainOfType: readAsyncMain, frontendTypesOf: asyncFrontendTypesOf },
};

/**
 * Gives the file an app's frontend is written against, as text, from the files
 * of the app that it is made of: `manifest.json`, `schema/main.json` and the
 * default locale directory's `app-strings.json`, each checked as `validateApp`
 * checks it. Nothing else of the app is needed, since the types are generated
 * before the frontend is built.
 */
export const readFrontendTypes = Effect.fn('readFrontendTypes')(function* (files: AppFiles): Effect.fn.Return<string, InvalidApp> {
	const manifest = yield* readManifest(files);
	const { readMainOfType, frontendTypesOf } = GENERATORS[manifest.type];
	const main = yield* readJson({ files, file: MAIN_FILE }).pipe(Effect.flatMap(readMainOfType));
	const appStrings = yield* readDefaultAppStrings({ files, manifest });
	return frontendTypesOf({ main, appStrings, appStringsFile: appStringsFileOf(manifest.defaultLocaleDirectory) });
});
