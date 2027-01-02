import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { allAtOnce } from '../../../../test/test_app.ts';
import { refusalOf } from '../../test/making.ts';
import { checkDefaultConfig } from '../default_config.ts';

const file = 'schema/default-config.json';
const { init, defaultConfig } = allAtOnce();

it('takes one that fits, and gives nothing', () => {
	expect(Effect.runSync(checkDefaultConfig({ file, init, given: defaultConfig }))).toBeUndefined();
});

it('tells what does not fit, in that file', () => {
	expect(refusalOf(checkDefaultConfig({ file, init, given: { ...defaultConfig, sceneCount: 9 } }))).toEqual({
		file,
		mistakes: [{ path: 'sceneCount', message: 'must be a whole number from 1 to 5' }],
	});
});
