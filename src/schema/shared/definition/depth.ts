/** How deep the JSON of a definition is nested, which is held to a limit before anything goes through it. */
import { Effect } from 'effect';
import { type InvalidApp, invalidAt } from '../../../app/failure.ts';
import { APP_LIMITS } from '../../../app/limits.ts';

/** Gives the place of the first list or object that is inside too many others, or `undefined`. `depth` counts those that `value`, at `path`, is inside of. */
const findTooDeep = ({ value, path, depth }: { readonly value: unknown; readonly path: string; readonly depth: number }): string | undefined => {
	if (typeof value !== 'object' || value === null) {
		return undefined;
	}
	if (depth >= APP_LIMITS.definition.maxDepth) {
		return path;
	}
	const isList = Array.isArray(value);
	for (const [key, part] of Object.entries(value)) {
		const step = isList ? `[${key}]` : `${path === '' ? '' : '.'}${key}`;
		const found = findTooDeep({ value: part, path: `${path}${step}`, depth: depth + 1 });
		if (found !== undefined) {
			return found;
		}
	}
	return undefined;
};

/** Refuses the JSON `given` of `file` when more lists and objects are inside one another than a definition may have. */
export const checkDepth = ({ file, given }: { readonly file: string; readonly given: unknown }): Effect.Effect<void, InvalidApp> => {
	const path = findTooDeep({ value: given, path: '', depth: 0 });
	return path === undefined ? Effect.void : invalidAt({ file, path, message: `is more than ${APP_LIMITS.definition.maxDepth} levels deep` });
};
