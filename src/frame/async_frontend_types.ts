/** The file the frontend of an async app is written against: the app's own types, and the four messages between the frame and the site. */
import { actionTextOf, CONFIG_TEXT, headerOf, joinParts, MESSAGE_TO_FRAME_TEXT, READY_TEXT, stringsTextOf, type TypeSources, viewTextOf } from './shared_frontend_types.ts';

const RULES = [
	'Three rules are the frontend\'s to keep: listen before saying "ready"; take a',
	'message only from the page that holds the frame (event.source === window.parent);',
	'and draw the newest "show" at once, in place of the one before.',
];

const SHOW_TEXT = `/**
 * What the viewer is shown now. One comes for each tick whose view differs from
 * the one before, up to 33 a second, and the frame draws it at once: how what
 * it draws moves from one to the next is its own. A \`show\` is not answered,
 * since the views come by the clock and wait for no frame.
 */
export type ShowMessage = {
	readonly type: 'show';
	/** Which \`show\` it is, counted by the site. */
	readonly showNumber: number;
	readonly view: View;
	/** Whether sound is on: the frame plays no sound while it is off. */
	readonly isSoundOn: boolean;
	/** Whose view it is: an actor's index, or -1 for the audience. */
	readonly actorIndex: number;
	/** How much of the session has passed at the view's tick, in milliseconds; 0 for the view shown before the first tick. */
	readonly elapsedMilliseconds: number;
	/** How long the session lasts, in milliseconds, unless its rules end it before. */
	readonly sessionMilliseconds: number;
	/** How the session ended, once it is over: one score for each actor, a whole number; a higher score is better. */
	readonly result?: ReadonlyArray<number>;
};`;

const ACTION_TEXT = `/**
 * The action the person chose: a value of the tomaton's \`Action\`. It may be
 * sent at any time while the session goes on. A tick takes the last one sent
 * since the tick before.
 */
export type ActionMessage = { readonly type: 'action'; readonly action: TomatonAction };`;

const MESSAGE_TO_SITE_TEXT = `/** What the frame tells the site. */
export type MessageToSite = ReadyMessage | ActionMessage;`;

export const asyncFrontendTypesOf = ({ main, appStrings, appStringsFile }: TypeSources): string =>
	joinParts([
		headerOf({ appStringsFile, rules: RULES }),
		viewTextOf(main),
		actionTextOf(main),
		stringsTextOf({ appStrings, appStringsFile }),
		CONFIG_TEXT,
		SHOW_TEXT,
		MESSAGE_TO_FRAME_TEXT,
		READY_TEXT,
		ACTION_TEXT,
		MESSAGE_TO_SITE_TEXT,
	]);
