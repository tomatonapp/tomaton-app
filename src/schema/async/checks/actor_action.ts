/** `ActorAction`, the object of `$defs` that a tick's actions are given in. Its fields are ours, since whoever runs the session puts who sent an action beside it. */
import type { CelObjectSchema, TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect, Equal, Schema } from 'effect';
import { type InvalidApp, invalidAt } from '../../../app/failure.ts';
import { withoutDescriptions } from '../../shared/checks/descriptions.ts';
import { ACTION, INT, typeInWords } from '../../shared/checks/required_fields.ts';
import { MAIN_FILE } from '../../shared/files/file_paths.ts';

export const ACTOR_ACTION: CelObjectSchema = { type: 'object', properties: { actorIndex: INT, action: ACTION }, required: ['actorIndex', 'action'], additionalProperties: false };

const refuseActorAction = (message: string): Effect.Effect<never, InvalidApp> => invalidAt({ file: MAIN_FILE, path: '$defs.ActorAction', message });

const hasObjects = Schema.is(Schema.Struct({ $defs: Schema.Record(Schema.String, Schema.Unknown) }));

/** Refuses the JSON of a `main.json` whose `$defs` has no `ActorAction`. It is asked before the tomaton checks the JSON, which would tell the input that refers to it instead. JSON with no `$defs` is passed over, since the check of its form tells that. */
export const checkHasActorAction = (given: unknown): Effect.Effect<void, InvalidApp> =>
	hasObjects(given) && !Object.hasOwn(given.$defs, 'ActorAction') ? refuseActorAction(`is missing: it is ${typeInWords(ACTOR_ACTION)}`) : Effect.void;

/** Refuses a `main.json` whose `ActorAction` is not ours. Its descriptions do not count. */
export const checkActorAction = ({ $defs: { ActorAction: declared } }: TomatonDefinition): Effect.Effect<void, InvalidApp> =>
	declared !== undefined && Equal.equals(withoutDescriptions(declared), ACTOR_ACTION) ? Effect.void : refuseActorAction(`must be ${typeInWords(ACTOR_ACTION)}`);
