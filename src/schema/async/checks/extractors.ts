/** The extractors of the tomatons of an async app. */
import { ACTION, BOOL, LIST_OF_INT, LIST_OF_VIEW, type RequiredFields, VIEW } from '../../shared/checks/required_fields.ts';

/** What whoever runs the session reads out of the context of `main.json` after a tick. */
export const MAIN_EXTRACTORS: RequiredFields = {
	/** For each actor, in actor order, what they are shown now. */
	views: LIST_OF_VIEW,
	/** What the audience is shown now. */
	audienceView: VIEW,
	/** The session now with everything in it, which nobody is given until it is over; an app that hides nothing gives what the audience is shown. */
	revealedView: VIEW,
	/** Whether the session is over before its time is up. */
	isOver: BOOL,
	/** A score for each actor, read once the session is over. */
	result: LIST_OF_INT,
};

/** What is read out of an agent once it was given a view. */
export const AGENT_EXTRACTORS: RequiredFields = { action: ACTION };
