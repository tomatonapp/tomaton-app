import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { APP_LIMITS } from '../../../../app/limits.ts';
import { refusalOf } from '../../../sync/test/making.ts';
import { checkDepth } from '../depth.ts';

const file = 'schema/main.json';
const { maxDepth } = APP_LIMITS.definition;
/** `depth` lists inside one another. */
const lists = (depth: number): unknown => Array.from({ length: depth }).reduce((inner) => [inner], 5);

it('takes JSON as deep as it may be, and what is no list or object', () => {
	for (const given of [lists(maxDepth), { one: lists(maxDepth - 1) }, {}, [], null, 'text', 5]) {
		expect(Effect.runSync(checkDepth({ file, given }))).toBeUndefined();
	}
});

it('refuses JSON a level deeper, at the place of the first list or object that is', () => {
	expect(refusalOf(checkDepth({ file, given: lists(maxDepth + 1) }))).toEqual({ file, mistakes: [{ path: '[0]'.repeat(maxDepth), message: 'is more than 64 levels deep' }] });
	expect(refusalOf(checkDepth({ file, given: { shallow: 1, states: { start: lists(maxDepth) } } })).mistakes[0]?.path).toBe(`states.start${'[0]'.repeat(maxDepth - 2)}`);
});

it('refuses JSON that is nested without end, as JSON of 1 MB may be, and does not overflow the stack', () => {
	expect(refusalOf(checkDepth({ file, given: lists(500_000) })).file).toBe(file);
});
