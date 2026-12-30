import { expect, it } from 'vitest';
import { LIST_OF_ACTOR_ACTION } from '../required_fields.ts';

it('is a list of `ActorAction`', () => {
	expect(LIST_OF_ACTOR_ACTION).toEqual({ type: 'array', items: { $ref: '#/$defs/ActorAction' } });
});
