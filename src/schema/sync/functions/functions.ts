/** The functions that the expressions of a sync app may call, the same for every app: their signatures and their code. */
import { makeTomatonFunction, signaturesOf, type TomatonFunction } from '@tomatonapp/tomaton';
import { type RandomState, randomInt, seedRandom, shuffled } from './random.ts';

/** Where `random` and `shuffle` draw from, and leave the state to draw from next, since the tomaton hands a function its arguments and nothing else. Whoever runs a tomaton sets `state` before each call, and reads it after one that succeeded. */
export interface RandomSource {
	state: RandomState;
}

/** The largest and smallest whole numbers CEL holds: 64 bits, signed. */
const MAX_INT = 2n ** 63n - 1n;
const MIN_INT = -(2n ** 63n);

const INT = { type: 'integer' } as const;
const LIST_OF_INT = { type: 'array', items: INT } as const;
const LIST_OF_ANY = { type: 'array', items: { type: 'any', name: 'A' } } as const;

const makeRandom = (source: RandomSource): TomatonFunction => makeTomatonFunction({
	parameters: [INT, INT],
	returns: INT,
	code: (min, max) => {
		const { value, state } = randomInt({ state: source.state, min: Number(min), max: Number(max) });
		source.state = state;
		return BigInt(value);
	},
});

const makeShuffle = (source: RandomSource): TomatonFunction => makeTomatonFunction({
	parameters: [LIST_OF_ANY],
	returns: LIST_OF_ANY,
	code: (items) => {
		const { value, state } = shuffled({ state: source.state, items });
		source.state = state;
		return value;
	},
});

/** Fails when the total is past what CEL holds, as CEL's own `+` does. */
const sum = makeTomatonFunction({
	parameters: [LIST_OF_INT],
	returns: INT,
	code: (numbers) => {
		const total = numbers.reduce((added, number) => added + number, 0n);
		if (total > MAX_INT || total < MIN_INT) {
			throw new RangeError(`integer overflow: ${total}`);
		}
		return total;
	},
});

/** The functions, by name, with `random` and `shuffle` drawing from `source`. */
export const makeSyncFunctions = (source: RandomSource) => ({ random: makeRandom(source), shuffle: makeShuffle(source), sum });

/** The signatures alone, which a definition declares. */
export const SYNC_SIGNATURES = signaturesOf(makeSyncFunctions({ state: seedRandom([]) }));
