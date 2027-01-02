/**
 * An app that hides something, by one step and the three extractors that make
 * the views of it. Each actor holds two cards, and puts one on the pile when
 * they are active: the one the action names, or the first of their hand when
 * they do not hold it. A card higher than the one it is put on scores 1.
 */
import { type CelObject, extractEffect, implementationsOf, makeTomatonEffect, proceedEffect, type TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { readDefinition } from '../../shared/definition/definition.ts';
import { FORM_WITH_EXTRACTORS, FORM_WITHOUT_EXTRACTORS } from '../../shared/definition/form.ts';
import { INIT_FILE, INITIAL_CONTEXT_FILE, MAIN_FILE } from '../../shared/files/file_paths.ts';
import { makeSyncFunctions } from '../../shared/functions/functions.ts';
import { seedRandom } from '../../shared/functions/random.ts';
import { validateSyncSchema } from '../sync_schema.ts';
import { AGENT_FILE, EXAMPLE_MANIFEST, readAppFiles } from './making.ts';

const files = readAppFiles(new URL('example_with_hands/', import.meta.url));
const jsonOf = (file: string) => JSON.parse(new TextDecoder().decode(files.get(file)));
const main = Effect.runSync(readDefinition({ file: MAIN_FILE, form: FORM_WITH_EXTRACTORS, given: jsonOf(MAIN_FILE) }));
const init = Effect.runSync(readDefinition({ file: INIT_FILE, form: FORM_WITHOUT_EXTRACTORS, given: jsonOf(INIT_FILE) }));
const agent = Effect.runSync(readDefinition({ file: AGENT_FILE, form: FORM_WITH_EXTRACTORS, given: jsonOf(AGENT_FILE) }));

const ACTORS = [0, 1, 2];
const functions = implementationsOf(makeSyncFunctions({ state: seedRandom([1, 2, 3, 4]) }));
const makeRunnable = (definition: TomatonDefinition) => Effect.runSync(makeTomatonEffect({ definition, functions }));
const tomaton = makeRunnable(main);
const acting = makeRunnable(agent);

type Cards = ReadonlyArray<number>;
interface Hidden {
	readonly pile: Cards;
	readonly hands: ReadonlyArray<Cards>;
}
interface Input {
	readonly actorIndex: number;
	readonly action: { readonly card: number };
}
/** The input of an extractor where nobody is meant and nobody has acted. */
const NOBODY: Input = { actorIndex: -1, action: { card: 0 } };

const read = ({ context, input = NOBODY, extractor }: { readonly context: CelObject; readonly input?: Input; readonly extractor: string }) =>
	extractEffect({ tomaton, context, input: { actors: ACTORS, ...input }, extractors: [extractor] }).pipe(Effect.map(({ [extractor]: value }) => value as any));

const prepare = proceedEffect({ tomaton: makeRunnable(init), context: jsonOf(INITIAL_CONTEXT_FILE), input: { actors: ACTORS, config: {} } });

/** What is hidden, with `card` moved from the hand of `actorIndex` to the pile. */
const withCardPut = ({ hidden: { pile, hands }, actorIndex, card }: { readonly hidden: Hidden; readonly actorIndex: number; readonly card: number }): Hidden => ({
	pile: [...pile, card],
	hands: hands.map((hand, index) => (index === actorIndex ? hand.filter((held) => held !== card) : hand)),
});

/** Refuses views, of the call given `input`, that are not of the whole pile and of the viewer's own hand alone, and revealed views that are not of every hand. */
const expectOnlyTheirOwnHandButRevealed = Effect.fn(function* ({ context, input, hidden: { pile, hands } }: { readonly context: CelObject; readonly input: Input; readonly hidden: Hidden }) {
	expect(yield* read({ context, input, extractor: 'views' })).toEqual(ACTORS.map((actor) => [{ pile, hand: hands[actor], hands: [] }]));
	expect(yield* read({ context, input, extractor: 'audienceViews' })).toEqual([{ pile, hand: [], hands: [] }]);
	expect(yield* read({ context, input, extractor: 'revealedViews' })).toEqual([{ pile, hand: [], hands }]);
});

/** A whole session, from its start to its end, whose actions `chooseAction` gives. Every call's views are held to what each viewer may see. */
const runSession = Effect.fn(function* (chooseAction: (given: { readonly context: CelObject; readonly hidden: Hidden; readonly actorIndex: number }) => Effect.Effect<Input['action'], unknown>) {
	let context = yield* prepare;
	let hidden: Hidden = { pile: [], hands: context.hands as unknown as Hidden['hands'] };
	expect(new Set(hidden.hands.flat()).size).toBe(6);
	yield* expectOnlyTheirOwnHandButRevealed({ context, input: NOBODY, hidden });

	for (let calls = 0; calls < 6; calls++) {
		const actorIndex = calls % ACTORS.length;
		expect(yield* read({ context, extractor: 'isOver' })).toBe(false);
		expect(yield* read({ context, extractor: 'activeActors' })).toEqual([actorIndex]);
		const action = yield* chooseAction({ context, hidden, actorIndex });
		const [first = 0, ...others] = hidden.hands[actorIndex] ?? [];
		hidden = withCardPut({ hidden, actorIndex, card: others.includes(action.card) ? action.card : first });
		const input = { actorIndex, action };
		context = yield* proceedEffect({ tomaton, context, input: { actors: ACTORS, ...input } });
		yield* expectOnlyTheirOwnHandButRevealed({ context, input, hidden });
	}

	expect(yield* read({ context, extractor: 'isOver' })).toBe(true);
	expect(yield* read({ context, extractor: 'activeActors' })).toEqual([]);
	const { pile } = hidden;
	expect(yield* read({ context, extractor: 'result' })).toEqual(ACTORS.map((actor) => pile.filter((card, index) => index % ACTORS.length === actor && index > 0 && card > (pile[index - 1] ?? 0)).length));
});

it('is taken', () => {
	expect(Effect.runSync(validateSyncSchema({ files, manifest: EXAMPLE_MANIFEST }))).toBeUndefined();
});

describe('shows each actor their own hand, the audience none and the revealed views every one, from the start of a session to its end', () => {
	it('with the actions of its agent, which is given its own hand alone', () => Effect.runPromise(runSession(Effect.fn(function* ({ context, hidden, actorIndex }) {
		const info = yield* read({ context, input: { ...NOBODY, actorIndex }, extractor: 'info' });
		expect(info).toEqual({ pile: hidden.pile, hand: hidden.hands[actorIndex] });
		const { action } = yield* extractEffect({ tomaton: acting, context: {}, input: { actors: ACTORS, actorIndex, info }, extractors: ['action'] });
		return action as unknown as Input['action'];
	}))));

	it.each<readonly [string, (hidden: Hidden, actorIndex: number) => number]>([
		['the second card of a hand', ({ hands }, actorIndex) => hands[actorIndex]?.at(-1) ?? 0],
		['a card of another actor', ({ hands }, actorIndex) => hands[(actorIndex + 1) % ACTORS.length]?.[0] ?? 0],
		['a card of the pile', ({ pile }) => pile[0] ?? 0],
		['no card there is', () => 0],
		['the least number', () => Number.MIN_SAFE_INTEGER],
		['the greatest number', () => Number.MAX_SAFE_INTEGER],
	])('with actions that name %s', (_, chooseCard) => Effect.runPromise(runSession(({ hidden, actorIndex }) => Effect.succeed({ card: chooseCard(hidden, actorIndex) }))));
});

it('fails to give the info of nobody', () => {
	const failure = Effect.runSync(Effect.flip(prepare.pipe(Effect.andThen((context) => read({ context, extractor: 'info' })))));
	expect(failure).toMatchObject({ path: 'extractors.info', message: expect.stringContaining('index -1 < 0') });
});
