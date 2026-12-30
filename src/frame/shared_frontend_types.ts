/**
 * What the file an app's frontend is written against holds in an app of any
 * type: its first lines, the types of the app's own that every app has, and
 * the messages that are the same.
 */
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import type { AppStrings } from '../metadata/locale_directory/app_strings.ts';
import { ACTION, VIEW } from '../schema/shared/checks/required_fields.ts';
import { MAIN_FILE } from '../schema/shared/files/file_paths.ts';
import { toAppStringsText, toTypeText } from './type_text.ts';

/** The version of the messages the file's types are for: what `ready` says. */
export const MESSAGES_VERSION = 1;

/** What the file is generated from. */
export interface TypeSources {
	readonly main: TomatonDefinition;
	/** The default locale directory's, or `undefined` for an app with no words of its own. */
	readonly appStrings: AppStrings | undefined;
	/** Where the app strings are, or would be. */
	readonly appStringsFile: string;
}

/** The first lines of the file: where it was generated from, by what, what it is for, and the `rules` a frontend keeps, each a line of the comment. */
export const headerOf = ({ appStringsFile, rules }: { readonly appStringsFile: string; readonly rules: ReadonlyArray<string> }): string =>
	[
		`// Generated from ${MAIN_FILE} and ${appStringsFile} by tomaton-app-types. Do not edit.`,
		'//',
		"// The types of what this app's frontend and the site say to each other: the",
		'// frame listens with window.addEventListener(\'message\', ...) and reads a',
		"// MessageToFrame, and sends a MessageToSite with window.parent.postMessage(message, '*').",
		...rules.map((line) => `// ${line}`),
	].join('\n');

export const viewTextOf = ({ $defs: defs }: TomatonDefinition): string =>
	`/** What an actor, or the audience, is shown at one point of a session: \`View\` of ${MAIN_FILE}. */
export type View = ${toTypeText({ schema: VIEW, defs, depth: 0 })};`;

export const actionTextOf = ({ $defs: defs }: TomatonDefinition): string =>
	`/** The tomaton's one action, which an actor sends: \`Action\` of ${MAIN_FILE}. */
export type TomatonAction = ${toTypeText({ schema: ACTION, defs, depth: 0 })};`;

export const stringsTextOf = ({ appStrings, appStringsFile }: Omit<TypeSources, 'main'>): string =>
	`/** The app's own words in one locale, as ${appStringsFile} has them${appStrings === undefined ? ' (the app has none)' : ''}: every locale directory's have this shape. */
export type Strings = ${toAppStringsText({ value: appStrings ?? {}, depth: 0 })};`;

/** `config`, with the actors it says. */
export const CONFIG_TEXT = `/** One actor of the session, in actor order, as the site tells the frame. */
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
};`;

/** What the site tells the frame, of `config` and `show`. */
export const MESSAGE_TO_FRAME_TEXT = `/** What the site tells the frame. */
export type MessageToFrame = ConfigMessage | ShowMessage;`;

export const READY_TEXT = `/** The frame can take messages: said once its listener is in place, with the version of the messages it speaks. */
export type ReadyMessage = { readonly type: 'ready'; readonly version: ${MESSAGES_VERSION} };`;

/** The parts of the file, in order, as its text. */
export const joinParts = (parts: ReadonlyArray<string>): string => `${parts.join('\n\n')}\n`;
