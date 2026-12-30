import { type CelObjectSchema, implementationsOf, makeTomaton, proceed, type TomatonDefinition, validateTomaton } from '@tomatonapp/tomaton';
import { describe, expect, it } from 'vitest';
import { makeSyncFunctions, type RandomSource, SYNC_SIGNATURES } from '../functions.ts';
import { seedRandom } from '../random.ts';
import { as } from '../../../sync/test/making.ts';

const LIST: CelObjectSchema['properties'][string] = { type: 'array', items: { type: 'integer' } };
const EMPTY = { type: 'object', properties: {}, required: [], additionalProperties: false } as const;

/** The list of int that `expression` gives within a tomaton, where CEL calls the functions, drawing from `source`. */
const valueOf = ({ source, expression }: { readonly source: RandomSource; readonly expression: string }) => {
	const definition: TomatonDefinition = {
		$defs: {},
		context: { type: 'object', properties: { value: LIST }, required: ['value'], additionalProperties: false },
		input: EMPTY,
		functions: SYNC_SIGNATURES,
		states: { start: { assigns: [{ path: as('ctx.value', 'ctx'), value: as(expression, 'ctx', 'random', 'shuffle', 'sum') }], next: as('to.final', 'to') } },
		extractors: {},
	};
	validateTomaton({ definition });
	const tomaton = makeTomaton({ definition, functions: implementationsOf(makeSyncFunctions(source)) });
	return proceed({ tomaton, context: { value: [1, 2, 3, 4, 5, 6, 7, 8] }, input: {} }).value;
};

/**
 * What each seed draws: `random` in four ranges one after another, then
 * `shuffle` of 1 to 8, and the state after. They are held here so that a
 * change of the code never has a seed draw something else, which would change
 * every session that is proceeded again from its seeds.
 */
const DRAWN_FROM_SEEDS = [
	{ seed: [1, 2, 3, 4], start: [2338928892, 3947814656, 558821494, 4199105962], numbers: [5, 17, 242107, 373982267], order: [1, 3, 4, 6, 5, 2, 8, 7], after: [2039050833, 1573549042, 4072520165, 3672015082] },
	{ seed: [0, 0, 0, 0], start: [2605575150, 4164057537, 4035249484, 426409892], numbers: [3, 18, -225238, 879057133], order: [5, 6, 2, 1, 3, 8, 4, 7], after: [422946532, 3189845869, 1523145397, 2316779086] },
	{ seed: [2026], start: [2558194605, 3754323639, 1882294067, 4096828461], numbers: [4, 13, -196472, 1315055303], order: [4, 5, 8, 1, 2, 6, 3, 7], after: [2976301191, 2677405977, 947772652, 631320663] },
	{ seed: [-1, 4294967295, 7, 123456789], start: [3428037967, 2994771588, 1133877156, 3725644306], numbers: [5, 17, 632118, 524721766], order: [2, 6, 4, 5, 7, 3, 8, 1], after: [3064905595, 2718376514, 2041263520, 3645267192] },
];

it.each(DRAWN_FROM_SEEDS)('draws from the seed $seed the same numbers and the same order every time', ({ seed, start, numbers, order, after }) => {
	const source: RandomSource = { state: seedRandom(seed) };
	expect(source.state).toEqual(start);
	// Each in an expression of its own: CEL works out the last item of a list first.
	expect(['1, 6', '10, 20', '-1000000, 1000000', '0, 4294967295'].flatMap((range) => valueOf({ source, expression: `[random(${range})]` }))).toEqual(numbers);
	expect(valueOf({ source, expression: 'shuffle(ctx.value)' })).toEqual(order);
	expect(source.state).toEqual(after);
});

it('draws the same again once the state is set again', () => {
	const start = seedRandom([7]);
	const source: RandomSource = { state: start };
	const first = valueOf({ source, expression: 'shuffle(ctx.value)' });
	source.state = start;
	expect(valueOf({ source, expression: 'shuffle(ctx.value)' })).toEqual(first);
});

describe('random', () => {
	it.each([
		['random(6, 1)', 'random(6, 1): the first number must not be greater than the second'],
		['random(0, 4294967296)', 'random(0, 4294967296): the range is wider than 4294967296 numbers'],
		['random(0, 9007199254740993)', 'both ends must be whole numbers'],
	])('fails for %s, and draws nothing', (call, message) => {
		const start = seedRandom([1]);
		const source: RandomSource = { state: start };
		expect(() => valueOf({ source, expression: `[${call}]` })).toThrow(message);
		expect(source.state).toEqual(start);
	});
});

describe('sum', () => {
	const code = makeSyncFunctions({ state: seedRandom([1]) }).sum.code as unknown as (numbers: ReadonlyArray<bigint>) => bigint;

	it('adds up a list of int, and draws nothing', () => {
		const start = seedRandom([1]);
		const source: RandomSource = { state: start };
		expect(valueOf({ source, expression: '[sum(ctx.value), sum([]), sum([5, -8])]' })).toEqual([36, 0, -3]);
		expect(source.state).toEqual(start);
	});

	it('fails past what CEL holds, as its own `+` does', () => {
		const most = 2n ** 63n - 1n;
		expect(code([most])).toBe(most);
		expect(() => code([most, 1n])).toThrow('integer overflow: 9223372036854775808');
		expect(() => code([-most, -2n])).toThrow('integer overflow: -9223372036854775809');
	});
});
