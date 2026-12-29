/**
 * The generator: the TypeScript file an app's frontend is written against,
 * the five messages between the frame and the site with the app's own
 * types filled in (its `View`, its `Info`, its one `TomatonAction` and its
 * `Strings`), so that the compiler checks what the frame reads and sends.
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
import { readManifest } from '../manifest/manifest.ts';
import { type AppStrings, appStringsFileOf, readDefaultAppStrings } from '../metadata/locale_directory/app_strings.ts';
import { ACTION, INFO, VIEW } from '../schema/sync/checks/required_fields.ts';
import { MAIN_FILE } from '../schema/sync/files/file_paths.ts';
import { readMain } from '../schema/sync/sync_tomatons.ts';
import { toAppStringsText, toTypeText } from './type_text.ts';

/** The version of the messages the file's types are for: what `ready` says. */
export const MESSAGES_VERSION = 1;

/** The app's own types: its view, its info and its action, which are three objects of the `$defs` of `main.json`, and its app strings. */
const appTypesTextOf = ({ main: { $defs: defs }, appStrings, appStringsFile }: { readonly main: TomatonDefinition; readonly appStrings: AppStrings | undefined; readonly appStringsFile: string }): string =>
	[
		`/** What an actor, or the audience, is shown at one point of a session: \`View\` of ${MAIN_FILE}. */`,
		`export type View = ${toTypeText({ schema: VIEW, defs, depth: 0 })};`,
		'',
		`/** What an actor chooses the action from, worked out for them alone: \`Info\` of ${MAIN_FILE}. Never for the audience. */`,
		`export type Info = ${toTypeText({ schema: INFO, defs, depth: 0 })};`,
		'',
		`/** The tomaton's one action, which an actor sends: \`Action\` of ${MAIN_FILE}. */`,
		`export type TomatonAction = ${toTypeText({ schema: ACTION, defs, depth: 0 })};`,
		'',
		`/** The app's own words in one locale, as ${appStringsFile} has them${appStrings === undefined ? ' (the app has none)' : ''}: every locale directory's have this shape. */`,
		`export type Strings = ${toAppStringsText({ value: appStrings ?? {}, depth: 0 })};`,
	].join('\n');

/** The five messages, with the app's types in them, as the frame reads and sends them. The site's end of them is written apart, in the session controller, and a test of the devkit checks that the two say the same. */
const MESSAGES_TEXT = `/** One actor of the session, in actor order, as the site tells the frame. */
export type Actor = {
	/** The name they take part under: a person's own, or an agent's in the person's locale. */
	readonly name: string;
	/** Their icon, a PNG as a data: URL: the site's for a person, the app's for an agent. */
	readonly icon: string;
	readonly isAgent: boolean;
};

/** What is not a view: who takes part, and the app strings of the person's locale. Sent once after \`ready\`, before any \`show\`, and again when the person's locale changes. */
export type ConfigMessage = {
	readonly type: 'config';
	readonly actors: ReadonlyArray<Actor>;
	readonly strings: Strings;
	/** Which of the app's locales the strings are. */
	readonly locale: string;
};

/**
 * A view to show. With \`previousView\`, the frame plays the view change
 * between the two, with its sounds and its caption; with \`view\` alone, it
 * draws it at once, with no animation and no sound. The newest \`show\` takes
 * the place of the one being played: the view change being played ends at
 * once. Once a \`show\` is shown, the frame says \`shown\` with its number.
 */
export type ShowMessage = {
	readonly type: 'show';
	/** Which \`show\` it is, counted by the site: the frame says it back in \`shown\`. */
	readonly showNumber: number;
	readonly view: View;
	/** The view before it, when the view change to \`view\` is to be played. */
	readonly previousView?: View;
	/** Whether sound is on: the frame plays no sound while it is off. */
	readonly isSoundOn: boolean;
	/** Whose view it is: an actor's index, or -1 for the audience. */
	readonly actorIndex: number;
	/** Whether the person is active now: when not, the frame offers no UX. Only with the latest view of the session. */
	readonly isActive: boolean;
	/** What the person chooses the action from, with the latest view of the session, whether or not they are active now; never for the audience. */
	readonly info?: Info;
	/** What the person sent for the scene, which they may change until it is applied. */
	readonly submittedAction?: TomatonAction;
	/** The actors the session waits for, by index. */
	readonly awaitedActors: ReadonlyArray<number>;
	/** How the session ended, once it is over: one score for each actor, a whole number; a higher score is better. */
	readonly result?: ReadonlyArray<number>;
};

/** What the site tells the frame. */
export type MessageToFrame = ConfigMessage | ShowMessage;

/** The frame can take messages: said once its listener is in place, with the version of the messages it speaks. */
export type ReadyMessage = { readonly type: 'ready'; readonly version: ${MESSAGES_VERSION} };

/**
 * The \`show\` numbered \`showNumber\` is shown: its view change has been
 * played to its end, or its view, sent alone, has been drawn. Said once for
 * each \`show\`, and not for one whose view change a newer \`show\` ended. The
 * site counts the interval before the next view from when it is told, so a
 * frame that does not say it keeps the site waiting for the longest a view
 * change may take.
 */
export type ShownMessage = { readonly type: 'shown'; readonly showNumber: number };

/** The action the person chose, for the view shown: a value of the tomaton's \`Action\`. */
export type ActionMessage = { readonly type: 'action'; readonly action: TomatonAction };

/** What the frame tells the site. */
export type MessageToSite = ReadyMessage | ShownMessage | ActionMessage;`;

/** The first lines of the file: where it was generated from, by what, and what it is for. */
const headerOf = ({ appStringsFile }: { readonly appStringsFile: string }): string =>
	[
		`// Generated from ${MAIN_FILE} and ${appStringsFile} by tomaton-app-types. Do not edit.`,
		'//',
		"// The types of what this app's frontend and the site say to each other: the",
		'// frame listens with window.addEventListener(\'message\', ...) and reads a',
		"// MessageToFrame, and sends a MessageToSite with window.parent.postMessage(message, '*').",
		'// Four rules are the frontend\'s to keep: listen before saying "ready"; take a',
		'// message only from the page that holds the frame (event.source === window.parent);',
		'// end the view change being played when the next "show" arrives; and say "shown",',
		'// with the number of the "show", once its view change has been played to its end.',
	].join('\n');

/** The file an app's frontend is written against, as text. `appStrings` is the default locale directory's, or `undefined` for an app with no words of its own. */
const frontendTypesOf = ({ main, appStrings, defaultLocaleDirectory }: { readonly main: TomatonDefinition; readonly appStrings: AppStrings | undefined; readonly defaultLocaleDirectory: string }): string => {
	const appStringsFile = appStringsFileOf(defaultLocaleDirectory);
	return `${[headerOf({ appStringsFile }), appTypesTextOf({ main, appStrings, appStringsFile }), MESSAGES_TEXT].join('\n\n')}\n`;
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
	const main = yield* readJson({ files, file: MAIN_FILE }).pipe(Effect.flatMap(readMain));
	const appStrings = yield* readDefaultAppStrings({ files, manifest });
	return frontendTypesOf({ main, appStrings, defaultLocaleDirectory: manifest.defaultLocaleDirectory });
});
