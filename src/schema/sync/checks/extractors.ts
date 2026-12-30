/** The extractors of the tomatons of a sync app. */
import { ACTION, BOOL, LIST_OF_INT, LIST_OF_VIEW, type RequiredFields } from '../../shared/checks/required_fields.ts';
import { INFO, LIST_OF_LIST_OF_VIEW } from './required_fields.ts';

/** What whoever runs the session reads out of the context of `main.json`. */
export const MAIN_EXTRACTORS: RequiredFields = {
	/** Who may act now. */
	activeActors: LIST_OF_INT,
	/** What the actor `actorIndex` chooses its action from. */
	info: INFO,
	/** For each actor, in actor order, the views the last call showed them. */
	views: LIST_OF_LIST_OF_VIEW,
	/** The views the last call showed the audience. */
	audienceViews: LIST_OF_VIEW,
	/** The views of the last call with everything in them, which nobody is given until the session is over; an app that has none gives an empty list each time. */
	revealedViews: LIST_OF_VIEW,
	isOver: BOOL,
	/** A score for each actor, read once `isOver`. */
	result: LIST_OF_INT,
};

/** What is read out of an agent once it was given an info. */
export const AGENT_EXTRACTORS: RequiredFields = { action: ACTION };
