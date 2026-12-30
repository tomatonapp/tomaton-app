import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { addField, as, exampleFiles, type Files } from '../../schema/async/test/making.ts';
import { makeAsyncAgentSpec, makeAsyncInitSpec, makeAsyncMainSpec } from '../async_spec.ts';

const takesInit = new Ajv2020().compile(makeAsyncInitSpec());
const takesMain = new Ajv2020().compile(makeAsyncMainSpec());
const takesAgent = new Ajv2020().compile(makeAsyncAgentSpec());
const integer = { type: 'integer' };

it.each([
	['async-init.schema.json', makeAsyncInitSpec()],
	['async-main.schema.json', makeAsyncMainSpec()],
	['async-agent.schema.json', makeAsyncAgentSpec()],
])('has in spec/ what the code gives, as %s: `npm run spec` writes it again', (name, spec) => {
	expect(JSON.parse(readFileSync(new URL(`../../../spec/${name}`, import.meta.url), 'utf8'))).toEqual(spec);
});

it('takes the example', () => {
	const { init, main, agent } = exampleFiles();
	expect([takesInit(init), takesMain(main), takesAgent(agent)]).toEqual([true, true, true]);
});

it('refuses an init.json without the length of the session, and one with extractors', () => {
	expect(takesInit(exampleFiles(({ init }) => {
		delete init.input.properties.sessionMilliseconds;
	}).init)).toBe(false);
	expect(takesInit({ ...exampleFiles().init, extractors: {} })).toBe(false);
});

describe('the spec of main.json', () => {
	const takesAfter = (change: (main: Files['main']) => void) => takesMain(exampleFiles(({ main }) => change(main)).main);

	it('takes one whose `ActorAction` has a description', () => {
		expect(takesAfter((main) => {
			main.$defs.ActorAction.description = 'A step with who takes it';
		})).toBe(true);
	});

	it.each<readonly [string, (main: Files['main']) => void]>([
		['no `ActorAction`', (main) => {
			delete main.$defs.ActorAction;
		}],
		['an `ActorAction` with a field too many', (main) => addField({ object: main.$defs.ActorAction, name: 'more', type: integer })],
		['an `ActorAction` whose fields are in another order', (main) => {
			main.$defs.ActorAction.required.reverse();
		}],
		['the action of one actor in its input', (main) => addField({ object: main.input, name: 'action', type: { $ref: '#/$defs/Action' } })],
		['no time in its input', (main) => {
			delete main.input.properties.elapsedMilliseconds;
		}],
		['an extractor left out', (main) => {
			delete main.extractors.audienceView;
		}],
		['no revealed view', (main) => {
			delete main.extractors.revealedView;
		}],
		['an extractor `activeActors`', (main) => {
			main.extractors.activeActors = main.extractors.result;
		}],
		['views that are one view', (main) => {
			main.extractors.views.returns = main.extractors.audienceView.returns;
		}],
		['a revealed view that is a list', (main) => {
			main.extractors.revealedView = { ...as('[]'), returns: main.extractors.views.returns };
		}],
	])('refuses %s', (_, change) => {
		expect(takesAfter(change)).toBe(false);
	});
});

it('refuses an agent that is given an info, or a view of another name', () => {
	expect(takesAgent(exampleFiles(({ agent }) => addField({ object: agent.input, name: 'info', type: { $ref: '#/$defs/View' } })).agent)).toBe(false);
	expect(takesAgent(exampleFiles(({ agent }) => {
		agent.$defs.Ring = agent.$defs.View;
		agent.input.properties.view = { $ref: '#/$defs/Ring' };
	}).agent)).toBe(false);
});
