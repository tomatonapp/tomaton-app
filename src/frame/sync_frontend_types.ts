/**
 * The file the frontend of a sync app is written against: the app's own types,
 * and the five messages between the frame and the site. The site's end of them
 * is written apart, in the session controller, and a test of the devkit checks
 * that the two say the same.
 */
import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { MAIN_FILE } from '../schema/shared/files/file_paths.ts';
import { INFO } from '../schema/sync/checks/required_fields.ts';
import { actionTextOf, CONFIG_TEXT, headerOf, joinParts, MESSAGE_TO_FRAME_TEXT, READY_TEXT, stringsTextOf, type TypeSources, viewTextOf } from './shared_frontend_types.ts';
import { toTypeText } from './type_text.ts';

const RULES = [
	'Four rules are the frontend\'s to keep: listen before saying "ready"; take a',
	'message only from the page that holds the frame (event.source === window.parent);',
	'end the view change being played when the next "show" arrives; and say "shown",',
	'with the number of the "show", once its view change has been played to its end.',
];

const infoTextOf = ({ $defs: defs }: TomatonDefinition): string =>
	`/** What an actor chooses the action from, worked out for them alone: \`Info\` of ${MAIN_FILE}. Never for the audience. */
export type Info = ${toTypeText({ schema: INFO, defs, depth: 0 })};`;

const SHOW_TEXT = `/**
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
};`;

const SHOWN_TEXT = `/**
 * The \`show\` numbered \`showNumber\` is shown: its view change has been
 * played to its end, or its view, sent alone, has been drawn. Said once for
 * each \`show\`, and not for one whose view change a newer \`show\` ended. The
 * site counts the interval before the next view from when it is told, so a
 * frame that does not say it keeps the site waiting for the longest a view
 * change may take.
 */
export type ShownMessage = { readonly type: 'shown'; readonly showNumber: number };`;

const ACTION_TEXT = `/** The action the person chose, for the view shown: a value of the tomaton's \`Action\`. */
export type ActionMessage = { readonly type: 'action'; readonly action: TomatonAction };`;

const MESSAGE_TO_SITE_TEXT = `/** What the frame tells the site. */
export type MessageToSite = ReadyMessage | ShownMessage | ActionMessage;`;

export const syncFrontendTypesOf = ({ main, appStrings, appStringsFile }: TypeSources): string =>
	joinParts([
		headerOf({ appStringsFile, rules: RULES }),
		viewTextOf(main),
		infoTextOf(main),
		actionTextOf(main),
		stringsTextOf({ appStrings, appStringsFile }),
		CONFIG_TEXT,
		SHOW_TEXT,
		MESSAGE_TO_FRAME_TEXT,
		READY_TEXT,
		SHOWN_TEXT,
		ACTION_TEXT,
		MESSAGE_TO_SITE_TEXT,
	]);
