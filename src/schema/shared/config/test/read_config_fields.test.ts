import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { allAtOnce, pickUp, wholeAppOf } from '../../../../test/test_app.ts';
import { configFieldsOf } from '../config_fields.ts';
import { readConfigFields } from '../read_config_fields.ts';

it("gives the fields of the app's config and of each agent's, by its number", () => {
	const app = allAtOnce();
	expect(Effect.runSync(readConfigFields({ files: wholeAppOf(app), agentCount: 1 }))).toEqual({ config: configFieldsOf(app.init), agentConfigs: [configFieldsOf(app.agents[0]?.init)] });
	expect(Effect.runSync(readConfigFields({ files: wholeAppOf(pickUp()), agentCount: 2 }))).toEqual({ config: [], agentConfigs: [[], []] });
});
