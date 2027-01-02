/** The inputs of the tomatons of an async app. In each, `actors` is every actor's index, `[0, 1, ..., n - 1]`. */
import { CONFIG, INT, LIST_OF_INT, type RequiredFields, VIEW } from '../../shared/checks/required_fields.ts';
import { LIST_OF_ACTOR_ACTION } from './required_fields.ts';

/** The input of `init.json`: `sessionMilliseconds` is the length chosen for the session, and `config` what else was chosen. */
export const INIT_INPUT: RequiredFields = { actors: LIST_OF_INT, sessionMilliseconds: INT, config: CONFIG };

/** The input of `main.json`, which an extractor is given too. */
export const MAIN_INPUT: RequiredFields = {
	actors: LIST_OF_INT,
	/** The actions of the tick, at most one of each actor, in an order drawn for the tick; empty when nobody sent one. */
	actions: LIST_OF_ACTOR_ACTION,
	/** How much of the session has passed at the tick, counted from the ticks and read from no clock; 0 at the start, before the first. */
	elapsedMilliseconds: INT,
	/** The length chosen for the session. */
	sessionMilliseconds: INT,
};

/** The input of an agent: `actorIndex` is that of the actor it acts for, and `view` the one that actor was last shown. */
export const AGENT_INPUT: RequiredFields = { actors: LIST_OF_INT, actorIndex: INT, view: VIEW };
