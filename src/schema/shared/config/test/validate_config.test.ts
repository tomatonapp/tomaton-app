import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { allAtOnce, pickUp } from '../../../../test/test_app.ts';
import { configFieldsOf } from '../config_fields.ts';
import { validateConfig } from '../validate_config.ts';

const { init, defaultConfig, agents } = allAtOnce();
const fields = configFieldsOf(init);
const mistakesOf = (config: unknown) => Effect.runSync(Effect.flip(validateConfig({ fields, config }))).mistakes;

it('gives the very value it was given, for the app and for an agent', () => {
	expect(Effect.runSync(validateConfig({ fields, config: defaultConfig }))).toBe(defaultConfig);
	const config = { greatestNumber: 2 };
	expect(Effect.runSync(validateConfig({ fields: configFieldsOf(agents[0]?.init), config }))).toBe(config);
});

it('takes nothing but an empty object where there is nothing to choose', () => {
	const validateEmpty = (config: unknown) => validateConfig({ fields: configFieldsOf(pickUp().init), config });
	expect(Effect.runSync(validateEmpty({}))).toEqual({});
	expect(Effect.runSync(Effect.flip(validateEmpty({ sceneCount: 1 }))).mistakes).toEqual([{ path: 'sceneCount', message: 'Expected never' }]);
	expect(Effect.runSync(Effect.flip(validateEmpty([])))._tag).toBe('InvalidConfig');
});

describe('what it refuses', () => {
	it('is a field missing and one too many', () => {
		const { sceneCount: _, ...others } = defaultConfig;
		expect(mistakesOf({ ...others, more: 1 }).map(({ path }) => path).sort()).toEqual(['more', 'sceneCount']);
	});

	it.each([
		['sceneCount', 0, 'must be a whole number from 1 to 5'],
		['sceneCount', 6, 'must be a whole number from 1 to 5'],
		['sceneCount', 1.5, expect.any(String)],
		['sceneCount', '3', expect.any(String)],
		['startingScore', 'constructor', expect.any(String)],
		['isAnyNumberAdded', 1, expect.any(String)],
		['isAnyNumberAdded', null, expect.any(String)],
	])('is %s of %j, a value the field does not take', (path, value, message) => {
		expect(mistakesOf({ ...defaultConfig, [path]: value })).toEqual([{ path, message }]);
	});

	it.each([undefined, null, 5, 'small', []])('is %j, which is no object, as a whole', (config) => {
		expect(mistakesOf(config)[0]?.path).toBe('');
	});
});
