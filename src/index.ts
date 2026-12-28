/**
 * The tomaton app, and its checks: `readApp` is to an
 * app what `readTomaton` is to a tomaton. Besides the checks, `frame/` holds
 * what an app's frontend is served with and what an author writes one
 * against.
 *
 * An app is given as data, never as a directory (`AppFiles`), and
 * this entry imports nothing of Node's own, so that a Worker may import it:
 * `cli/` is the one folder whose files import from `node:`, and nothing in
 * this entry reaches it. It depends on `@tomatonapp/tomaton-v1`, which checks the
 * tomaton and each agent, and nothing in `tomaton-v1/` imports it.
 *
 * There is one validator for each type of file of an app, under
 * `app/`, at the same path as the files it checks. Every limit is in
 * `limits.ts`. What is about the app as a whole is beside `index.ts`,
 * and what the validators share is in `common/`.
 *
 * Reading order:
 *
 *   limits.ts                                every limit an app is checked against, by area
 *
 *   common/failure.ts                        InvalidApp: the one file found wrong, and why
 *   common/app_files.ts                      an app as data, and one of its files read as text, as JSON and as a form
 *   common/png.ts                            a PNG's header, and an icon, a square PNG small enough
 *
 *   app/manifest.ts                          manifest.json: its form, Manifest
 *   app/schema/tomaton.ts                       schema/tomaton.json: readTomaton
 *   app/schema/agents/agent.ts               schema/agents/<n>.json: one for each number the manifest counts
 *   app/metadata/locale_directory/display_strings.ts       metadata/<directory>/display-strings.json: its form, DisplayStrings
 *   app/metadata/locale_directory/app_strings.ts           metadata/<directory>/app-strings.json: texts, of the default's shape
 *   app/metadata/locale_directory/description.ts           metadata/<directory>/description.md: the pictures it shows
 *   app/metadata/images/picture.ts           metadata/images/<name>.png: shown by a description, a PNG small enough
 *   app/metadata/app_icon.ts                 metadata/app-icon.png: there, a square PNG small enough
 *   app/metadata/agent_icons/agent_icon.ts       metadata/agent-icons/<n>.png: of an agent, a square PNG small enough
 *   app/frontend/script.ts                   frontend/script.js: there, and small enough
 *   app/frontend/styles.ts                   frontend/styles.css: nothing but its place
 *
 *   layout.ts                                the app as a whole: its paths, its required files, its counts and sizes
 *   locale_directories.ts                    the folders of metadata/ against the manifest's map, and each locale directory put together
 *   index.ts                                 readApp: the validators, in order
 *
 *   spec/generate.ts                         the JSON Schema files in ../spec, generated from Manifest and DisplayStrings
 *
 *   frame/frame_page.ts                      the frame's page, an app's frontend in one document, and its policy, made together
 *   frame/file_pass.ts                       the file pass, which opens an app's files; an entry of its own, @tomatonapp/tomaton-app/file-pass
 *   frame/type_text.ts                      a tomaton's type declarations and its app strings, written as TypeScript types
 *   frame/frontend_types.ts                  the generator of the file an app's frontend is written against
 *
 *   cli/app_directory.ts                     a directory read into AppFiles; the second entry, @tomatonapp/tomaton-app/directory
 *   cli/validate.ts                          tomaton-app-validate <dir>... (npm run validate in a clone)
 *   cli/write_spec.ts                        tomaton-app-spec (npm run spec in a clone)
 *   cli/write_frontend_types.ts              tomaton-app-types <dir> <out file> (npm run types in a clone)
 */
import type { ValidTomaton, ValidAgent } from '@tomatonapp/tomaton-v1';
import { Effect } from 'effect';
import type { AppFiles } from './common/app_files.ts';
import { type LocaleDirectory, readLocaleDirectories } from './locale_directories.ts';
import { checkLayout } from './layout.ts';
import { checkScript } from './app/frontend/script.ts';
import { type Manifest, readManifest } from './app/manifest.ts';
import { checkAppIcon } from './app/metadata/app_icon.ts';
import { checkPictures } from './app/metadata/images/picture.ts';
import { checkAgentIcons } from './app/metadata/agent_icons/agent_icon.ts';
import { readTomatonFile } from './app/schema/tomaton.ts';
import { checkAgentFiles, readAgents } from './app/schema/agents/agent.ts';

export { InvalidApp, messageOfInvalidApp, WHOLE_APP } from './common/failure.ts';
export type { AppFiles } from './common/app_files.ts';
export { checkSquarePngFile } from './common/png.ts';
export type { LocaleDirectory } from './locale_directories.ts';
export { REQUIRED_FILES } from './layout.ts';
export { APP_LIMITS } from './limits.ts';
export { LOCALE_DIRECTORY_PATTERN, LOCALE_PATTERN, MANIFEST_FILE, Manifest, APP_SCHEMA_VERSION } from './app/manifest.ts';
export { DisplayStrings, displayStringsFileOf } from './app/metadata/locale_directory/display_strings.ts';
export { descriptionFileOf } from './app/metadata/locale_directory/description.ts';
export { PICTURE_FILE } from './app/metadata/images/picture.ts';
export { APP_ICON_FILE } from './app/metadata/app_icon.ts';
export { type AppStrings, type AppText, appStringsFileOf } from './app/metadata/locale_directory/app_strings.ts';
export { agentIconFileOf } from './app/metadata/agent_icons/agent_icon.ts';
export { type FramePageAndCsp, framePageAndCspOf } from './frame/frame_page.ts';
export { frontendTypesOf, MESSAGES_VERSION, readFrontendTypes } from './frame/frontend_types.ts';

/** An app that passed every check, with what the checks read of it. */
export interface ValidApp {
	readonly manifest: Manifest;
	readonly tomaton: ValidTomaton;
	/** Each agent, by its number: the first is `schema/agents/0.json`. */
	readonly agents: ReadonlyArray<ValidAgent>;
	/**
	 * What the app says in each locale directory, by the directory's name,
	 * the default locale directory first; a directory with no display strings
	 * or app strings of its own has the default's. Which locales each
	 * directory is for is `manifest.localeDirectories`.
	 */
	readonly directories: ReadonlyMap<string, LocaleDirectory>;
}

/**
 * Checks an app, each type of file with its own validator, what costs
 * least first. Succeeds with the `ValidApp`, or fails with
 * `InvalidApp` for the first file found wrong; what `readTomaton` and
 * `readAgent` refuse is passed on as a failure of the tomaton's or the agent's
 * file.
 */
export const readApp = Effect.fn('readApp')(function* (files: AppFiles) {
	yield* checkLayout(files);
	const manifest = yield* readManifest(files);
	yield* checkAgentFiles({ files, manifest });
	const tomaton = yield* readTomatonFile(files);
	const agents = yield* readAgents({ files, tomaton });
	const { directories, picturesShown } = yield* readLocaleDirectories({ files, manifest });
	yield* checkPictures({ files, shown: picturesShown });
	yield* checkAppIcon(files);
	yield* checkAgentIcons({ files, manifest });
	yield* checkScript(files);
	const read: ValidApp = { manifest, tomaton, agents, directories };
	return read;
});
