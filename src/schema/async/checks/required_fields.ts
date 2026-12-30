/** The type that an async app alone gives an input, beside those of every app. */
import { listOf } from '../../shared/checks/required_fields.ts';

/** The actions of a tick, each with who sent it: `ActorAction` is an object of `$defs` whose fields are ours. */
export const LIST_OF_ACTOR_ACTION = listOf({ $ref: '#/$defs/ActorAction' });
