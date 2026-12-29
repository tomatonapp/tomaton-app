import type { CelObjectSchema } from '@tomatonapp/tomaton';
import { expect, it } from 'vitest';
import { withoutDescriptions } from '../descriptions.ts';

const object = (fields: Partial<CelObjectSchema>): CelObjectSchema => ({ type: 'object', properties: {}, required: [], additionalProperties: false, ...fields });

it('leaves out the description of a type of each form, and nothing else of it', () => {
	const description = 'A note';
	expect(withoutDescriptions({ type: 'integer', minimum: 0, description })).toEqual({ type: 'integer', minimum: 0 });
	expect(withoutDescriptions({ type: 'string', enum: ['LIFT', 'SANDBAG'], maxLength: 7, description })).toEqual({ type: 'string', enum: ['LIFT', 'SANDBAG'], maxLength: 7 });
	expect(withoutDescriptions({ $ref: '#/$defs/Card', description })).toEqual({ $ref: '#/$defs/Card' });
	expect(withoutDescriptions({ type: 'array', items: { type: 'array', items: { type: 'boolean', description }, description }, maxItems: 3, description })).toEqual({
		type: 'array',
		items: { type: 'array', items: { type: 'boolean' } },
		maxItems: 3,
	});
});

it('leaves out the description of an object and those of its fields', () => {
	const card = object({ properties: { rank: { type: 'integer' }, marks: { type: 'array', items: { type: 'string' } } }, required: ['rank', 'marks'] });
	const described = object({ description: 'A card', properties: { rank: { type: 'integer', description: 'From 1' }, marks: { type: 'array', items: { type: 'string', description: 'A mark' } } }, required: ['rank', 'marks'] });
	expect(withoutDescriptions(described)).toEqual(card);
});

it('leaves a field that is named `description`, in `properties` and in `required`, without the description of its type', () => {
	const place = object({ description: 'A place', properties: { description: { type: 'string', description: 'What the place looks like' }, rank: { type: 'integer' } }, required: ['description', 'rank'] });
	expect(withoutDescriptions(place)).toEqual(object({ properties: { description: { type: 'string' }, rank: { type: 'integer' } }, required: ['description', 'rank'] }));
});

it('changes nothing in what it is given', () => {
	const given = object({ description: 'A card', properties: { rank: { type: 'integer', description: 'From 1' } }, required: ['rank'] });
	const before = structuredClone(given);
	withoutDescriptions(given);
	expect(given).toEqual(before);
});
