import type { TomatonDefinition } from '@tomatonapp/tomaton';
import type { Effect } from 'effect';
import { ensureNoMistakes, type InvalidApp } from '../../../app/failure.ts';
import { ACTION, BOOL, findDifferences, INFO, LIST_OF_INT, LIST_OF_LIST_OF_VIEW, LIST_OF_VIEW, type RequiredFields } from './required_fields.ts';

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

/** Refuses a definition whose extractors are not exactly the `requiredFields`, each with its type. */
export const checkExtractors = ({ file, requiredFields, definition: { extractors } }: { readonly file: string; readonly requiredFields: RequiredFields; readonly definition: TomatonDefinition }): Effect.Effect<void, InvalidApp> => {
	const declaredFields = Object.fromEntries(Object.entries(extractors).map(([name, { returns }]) => [name, returns]));
	const pathOfName = (name: string) => `extractors.${name}`;
	return ensureNoMistakes({ file, mistakes: findDifferences({ requiredFields, declaredFields, pathOfName, pathOfType: (name) => `${pathOfName(name)}.returns` }) });
};
