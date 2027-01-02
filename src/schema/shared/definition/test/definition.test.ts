import { signaturesOf } from '@tomatonapp/tomaton';
import { expect, it } from 'vitest';
import { completeDefinition, readDefinition } from '../definition.ts';
import { FORM_WITH_EXTRACTORS } from '../form.ts';
import { makeSyncFunctions } from '../../functions/functions.ts';
import { seedRandom } from '../../functions/random.ts';
import { addField, as, exampleDefinitions, exampleFiles, type Files, refusalOf } from '../../../sync/test/making.ts';

const file = 'schema/main.json';
const refusalWith = (change: (files: Files) => void) => refusalOf(readDefinition({ file, form: FORM_WITH_EXTRACTORS, given: exampleFiles(change).main }));

it('adds the functions to each, and to init.json and an agent\'s that it has no extractors', () => {
	const { init, main, agent, agentInit } = exampleFiles();
	const functions = signaturesOf(makeSyncFunctions({ state: seedRandom([1]) }));
	expect(exampleDefinitions()).toEqual({ init: { ...init, functions, extractors: {} }, main: { ...main, functions }, agent: { ...agent, functions }, agentInit: { ...agentInit, functions, extractors: {} } });
});

it('completes a definition as it is, whether or not its file was checked', () => {
	const { init, main, agent, agentInit } = exampleFiles();
	expect({ init: completeDefinition(init), main: completeDefinition(main), agent: completeDefinition(agent), agentInit: completeDefinition(agentInit) }).toEqual(exampleDefinitions());
});

it('tells JSON that is nested too deep before a part that is not taken', () => {
	const nested = Array.from({ length: 5000 }).reduce<unknown>((items) => ({ type: 'array', items }), { type: 'integer' });
	expect(refusalWith(({ main }) => {
		main.functions = {};
		main.context.properties.nested = nested;
	}).mistakes).toEqual([{ path: expect.stringMatching(/^context\.properties\.nested(\.items)+$/), message: 'is more than 64 levels deep' }]);
});

it('tells a part that is not taken before what the tomaton refuses', () => {
	expect(refusalWith(({ main }) => {
		main.functions = {};
		main.context = 5;
	})).toEqual({ file, mistakes: [{ path: 'functions', message: 'Expected no excess property' }] });
});

it('tells what the tomaton refuses at its place in the author\'s file', () => {
	expect(refusalWith(({ main }) => {
		main.states.start.next = as('action.count > 3 ? to.take : to.goOn', 'to');
		main.states.take.next = as('to.nowhere', 'to');
	})).toEqual({
		file,
		mistakes: [
			{ path: 'states.start.next', message: 'uses "action" and does not list it' },
			{ path: 'states.take.next', message: expect.stringContaining('nowhere') },
		],
	});
});

it('tells an input with the name of a function at the input, since the author writes no function', () => {
	expect(refusalWith(({ main }) => addField({ object: main.input, name: 'random', type: { type: 'integer' } }))).toEqual({
		file,
		mistakes: [{ path: 'input.properties.random', message: 'is the name of a function' }],
	});
});
