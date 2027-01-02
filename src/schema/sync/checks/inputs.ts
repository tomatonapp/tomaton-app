/** The inputs of the tomatons of a sync app. */
import { ACTION, CONFIG, INT, LIST_OF_INT, type RequiredFields } from '../../shared/checks/required_fields.ts';
import { INFO } from './required_fields.ts';

/** The input of `init.json`: `actors` is every actor's index, `[0, 1, ..., n - 1]`, and `config` what was chosen for the session. */
export const INIT_INPUT: RequiredFields = { actors: LIST_OF_INT, config: CONFIG };
/** The input of `main.json`: `actorIndex` is that of the actor who acts. An extractor is given the same input, where -1 is nobody. */
export const MAIN_INPUT: RequiredFields = { actors: LIST_OF_INT, actorIndex: INT, action: ACTION };
/** The input of an agent: `actorIndex` is that of the actor it acts for. */
export const AGENT_INPUT: RequiredFields = { actors: LIST_OF_INT, actorIndex: INT, info: INFO };
