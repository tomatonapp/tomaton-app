import type { TomatonDefinition } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { refusalOf } from '../../test/making.ts';
import { checkExtractors } from '../extractors.ts';
import { INT, VIEW } from '../required_fields.ts';

const file = 'schema/some.json';
const EXTRACTORS = {
	score: { expression: '1', scope: [], returns: INT },
	view: { expression: 'View()', scope: ['View'], returns: VIEW },
	more: { expression: '1', scope: [], returns: INT },
};

/** Checks a definition that has the extractors of `names`, of which `score` and `view` are required. */
const check = (...names: ReadonlyArray<keyof typeof EXTRACTORS>) =>
	checkExtractors({
		file,
		requiredFields: { score: INT, view: VIEW },
		definition: { extractors: Object.fromEntries(names.map((name) => [name, EXTRACTORS[name]])) } as unknown as TomatonDefinition,
	});

it('takes the required ones', () => {
	expect(Effect.runSync(check('score', 'view'))).toBeUndefined();
});

it('refuses one that is left out, and one too many', () => {
	expect(refusalOf(check('view', 'more'))).toEqual({
		file,
		mistakes: [{ path: 'extractors.score', message: 'is missing' }, { path: 'extractors.more', message: 'is not taken here' }],
	});
});
