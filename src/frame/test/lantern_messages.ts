// Generated from schema/main.json and metadata/en/app-strings.json by tomaton-app-types. Do not edit.
//
// The types of what this app's frontend and the site say to each other: the
// frame listens with window.addEventListener('message', ...) and reads a
// MessageToFrame, and sends a MessageToSite with window.parent.postMessage(message, '*').
// Three rules are the frontend's to keep: listen before saying "ready"; take a
// message only from the page that holds the frame (event.source === window.parent);
// and draw the newest "show" at once, in place of the one before.

/** What an actor, or the audience, is shown at one point of a session: `View` of schema/main.json. */
export type View = {
	readonly places: ReadonlyArray<number>;
	readonly lantern: number;
	/** The time at which the lantern jumps next, in milliseconds, or -1 where it is not told */
	readonly jumpsAt: number;
	readonly scores: ReadonlyArray<number>;
};

/** The tomaton's one action, which an actor sends: `Action` of schema/main.json. */
export type TomatonAction = {
	/** One place to either side, or 0 to stay */
	readonly step: number;
};

/** The app's own words in one locale, as metadata/en/app-strings.json has them: every locale directory's have this shape. */
export type Strings = {
	readonly left: string;
};

/** One actor of the session, in actor order, as the site tells the frame. */
export type Actor = {
	/** The name they take part under: a person's own, or an agent's in the person's locale. */
	readonly name: string;
	/** Their icon, a PNG as a data: URL: the site's for a person, the app's for an agent. */
	readonly icon: string;
	readonly isAgent: boolean;
};

/** What is not a view: who takes part, and the app strings of the person's locale. Sent once after `ready`, before any `show`, and again when the person's locale changes. */
export type ConfigMessage = {
	readonly type: 'config';
	readonly actors: ReadonlyArray<Actor>;
	readonly strings: Strings;
	/** Which of the app's locales the strings are. */
	readonly locale: string;
};

/**
 * What the viewer is shown now. One comes for each tick whose view differs from
 * the one before, up to 33 a second, and the frame draws it at once: how what
 * it draws moves from one to the next is its own. A `show` is not answered,
 * since the views come by the clock and wait for no frame.
 */
export type ShowMessage = {
	readonly type: 'show';
	/** Which `show` it is, counted by the site. */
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
};

/** What the site tells the frame. */
export type MessageToFrame = ConfigMessage | ShowMessage;

/** The frame can take messages: said once its listener is in place, with the version of the messages it speaks. */
export type ReadyMessage = { readonly type: 'ready'; readonly version: 1 };

/**
 * The action the person chose: a value of the tomaton's `Action`. It may be
 * sent at any time while the session goes on. A tick takes the last one sent
 * since the tick before.
 */
export type ActionMessage = { readonly type: 'action'; readonly action: TomatonAction };

/** What the frame tells the site. */
export type MessageToSite = ReadyMessage | ActionMessage;
