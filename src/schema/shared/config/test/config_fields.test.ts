import { describe, expect, it } from 'vitest';
import { allAtOnce, pickUp } from '../../../../test/test_app.ts';
import { configFieldOf, configFieldsOf } from '../config_fields.ts';

describe('configFieldsOf', () => {
	it("gives each field of the config with its kind and its limits, in the order of `required`, of an app's init.json and an agent's", () => {
		const { init, agents: [agent] } = allAtOnce();
		expect(configFieldsOf(init)).toEqual([
			{ name: 'sceneCount', kind: 'integer', minimum: 1, maximum: 5 },
			{ name: 'startingScore', kind: 'string', values: ['zero', 'own-index'] },
			{ name: 'isAnyNumberAdded', kind: 'boolean' },
		]);
		expect(configFieldsOf(agent?.init)).toEqual([{ name: 'greatestNumber', kind: 'integer', minimum: 1, maximum: 5 }]);
	});

	it('reads the order from `required`, since the keys of an object may be kept in another', () => {
		const { init } = allAtOnce();
		const { Config } = init.$defs;
		Config.properties = Object.fromEntries(Object.entries(Config.properties).reverse());
		expect(configFieldsOf(init).map(({ name }) => name)).toEqual(['sceneCount', 'startingScore', 'isAnyNumberAdded']);
	});

	it('gives none where there is nothing to choose', () => {
		expect(configFieldsOf(pickUp().init)).toEqual([]);
	});
});

describe('configFieldOf', () => {
	it.each([
		[{ type: 'integer' }],
		[{ type: 'integer', minimum: 1 }],
		[{ type: 'integer', maximum: 1 }],
		[{ type: 'number', minimum: 0, maximum: 1 }],
		[{ type: 'string' }],
		[{ type: 'string', enum: ['small'], maxLength: 5 }],
		[{ type: 'array', items: { type: 'boolean' } }],
		[{ $ref: '#/$defs/Pile' }],
	] as const)('gives none for %j, which no form can show', (type) => {
		expect(configFieldOf({ name: 'pile', type })).toBeUndefined();
	});
});
