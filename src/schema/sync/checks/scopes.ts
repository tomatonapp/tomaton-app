/** What an expression of a sync app may not list in its scope, beyond what the tomaton holds. A valid definition lists every name an expression uses, so the scopes alone are read. */
import type { Expression, States, TomatonDefinition } from '@tomatonapp/tomaton';
import type { Effect } from 'effect';
import { ensureNoMistakes, type InvalidApp, type Mistake } from '../../../app/failure.ts';

/** What draws. It leaves another random state behind, so it is only for where the context is changed. */
const PROHIBITED_NAMES: ReadonlyArray<string> = ['random', 'shuffle'];

/** The scope of one expression, and where the expression is in its file. */
interface FoundScope {
	readonly path: string;
	readonly scope: Expression['scope'];
}

/** The scope of the `path` of every assign. An assign's `value` has no such function, since nothing is prohibited where `random` and `shuffle` are called. */
const scopesOfPaths = (states: States): ReadonlyArray<FoundScope> =>
	Object.entries(states).flatMap(([name, { assigns }]) =>
		assigns.map(({ path: { scope } }, index) => ({ path: `states.${name}.assigns[${index}].path`, scope })));

/** The scope of the `next` of every state. */
const scopesOfNexts = (states: States): ReadonlyArray<FoundScope> =>
	Object.entries(states).map(([name, { next: { scope } }]) => ({ path: `states.${name}.next`, scope }));

/** The scope of every extractor. */
const scopesOfExtractors = (extractors: TomatonDefinition['extractors']): ReadonlyArray<FoundScope> =>
	Object.entries(extractors).map(([name, { scope }]) => ({ path: `extractors.${name}`, scope }));

/** A mistake for each prohibited name that `scope` lists. */
const findProhibitedNames = ({ path, scope }: FoundScope): ReadonlyArray<Mistake> =>
	PROHIBITED_NAMES
		.filter((name) => scope.includes(name))
		.map((name) => ({ path, message: `must not list "${name}": it may be called only in the \`value\` of an assign` }));

/** Refuses a `path`, a `next` or an extractor that lists what draws. */
export const checkScopes = ({ file, definition: { states, extractors } }: { readonly file: string; readonly definition: TomatonDefinition }): Effect.Effect<void, InvalidApp> =>
	ensureNoMistakes({
		file,
		mistakes: [...scopesOfPaths(states), ...scopesOfNexts(states), ...scopesOfExtractors(extractors)].flatMap((found) => findProhibitedNames(found)),
	});
