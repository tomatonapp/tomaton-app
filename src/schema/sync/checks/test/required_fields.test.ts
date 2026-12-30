import { expect, it } from 'vitest';
import { INFO, LIST_OF_LIST_OF_VIEW } from '../required_fields.ts';

it('are an info, and a list of the views of each actor', () => {
	expect(INFO).toEqual({ $ref: '#/$defs/Info' });
	expect(LIST_OF_LIST_OF_VIEW).toEqual({ type: 'array', items: { type: 'array', items: { $ref: '#/$defs/View' } } });
});
