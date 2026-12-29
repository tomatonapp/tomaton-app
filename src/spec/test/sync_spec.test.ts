import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { addField, as, exampleFiles, type Files } from '../../schema/sync/test/making.ts';
import { makeSyncAgentSpec, makeSyncInitSpec, makeSyncMainSpec } from '../sync_spec.ts';

const takesInit = new Ajv2020().compile(makeSyncInitSpec());
const takesMain = new Ajv2020().compile(makeSyncMainSpec());
const takesAgent = new Ajv2020().compile(makeSyncAgentSpec());
const integer = { type: 'integer' };

it.each([
	['sync-init.schema.json', makeSyncInitSpec()],
	['sync-main.schema.json', makeSyncMainSpec()],
	['sync-agent.schema.json', makeSyncAgentSpec()],
])('has in spec/ what the code gives, as %s: `npm run spec` writes it again', (name, spec) => {
	expect(JSON.parse(readFileSync(new URL(`../../../spec/${name}`, import.meta.url), 'utf8'))).toEqual(spec);
});

it('says nothing of functions but in words', () => {
	expect(makeSyncMainSpec()).not.toHaveProperty(['properties', 'functions']);
	expect(Object.keys(makeSyncMainSpec().$defs as object)).not.toContain('FunctionSignature');
});

it('takes the example', () => {
	const { init, main, agent } = exampleFiles();
	expect([takesInit(init), takesMain(main), takesAgent(agent)]).toEqual([true, true, true]);
});

describe('the spec of init.json', () => {
	it.each<readonly [string, (init: any) => void]>([
		['functions', (init) => {
			init.functions = {};
		}],
		['extractors', (init) => {
			init.extractors = {};
		}],
		['an initial context', (init) => {
			init.initialContext = {};
		}],
		['another input', (init) => addField({ object: init.input, name: 'actorIndex', type: integer })],
		['what the tomaton refuses', (init) => {
			delete init.states.start;
		}],
	])('refuses %s', (_, change) => {
		expect(takesInit(exampleFiles(({ init }) => change(init)).init)).toBe(false);
	});
});

describe('the spec of main.json', () => {
	it.each<readonly [string, (main: Files['main']) => void]>([
		['functions', (main) => {
			main.functions = {};
		}],
		['an initial context', (main) => {
			main.initialContext = {};
		}],
		['an input left out', (main) => {
			delete main.input.properties.actors;
		}],
		['one input too many', (main) => addField({ object: main.input, name: 'more', type: integer })],
		['an action that is no object', (main) => {
			main.input.properties.action = integer;
		}],
		['an action of another name', (main) => {
			main.$defs.Take = main.$defs.Action;
			main.input.properties.action = { $ref: '#/$defs/Take' };
		}],
		['an extractor left out', (main) => {
			delete main.extractors.result;
		}],
		['one extractor too many', (main) => {
			main.extractors.more = main.extractors.isOver;
		}],
		['an info that is a list', (main) => {
			main.extractors.info.returns = main.extractors.views.returns;
		}],
		['views that are those of one viewer', (main) => {
			main.extractors.views.returns = main.extractors.audienceViews.returns;
		}],
		['views that are one object', (main) => {
			main.extractors.views.returns = main.extractors.info.returns;
		}],
		['no views of the audience', (main) => {
			delete main.extractors.audienceViews;
		}],
		['no revealed views', (main) => {
			delete main.extractors.revealedViews;
		}],
		['a score alone as the result', (main) => {
			main.extractors.result = { ...as('1'), returns: integer };
		}],
	])('refuses %s', (_, change) => {
		expect(takesMain(exampleFiles(({ main }) => change(main)).main)).toBe(false);
	});
});

describe('the spec of an agent', () => {
	it.each<readonly [string, (agent: Files['agent']) => void]>([
		['functions', (agent) => {
			agent.functions = {};
		}],
		['an initial context', (agent) => {
			agent.initialContext = {};
		}],
		['an action in the input', (agent) => addField({ object: agent.input, name: 'action', type: { $ref: '#/$defs/Action' } })],
		['an info of another name', (agent) => {
			agent.$defs.Pile = agent.$defs.Info;
			agent.input.properties.info = { $ref: '#/$defs/Pile' };
		}],
		['an extractor of another name', (agent) => {
			agent.extractors = { getAction: agent.extractors.action };
		}],
		['one extractor too many', (agent) => {
			agent.extractors.more = agent.extractors.action;
		}],
		['an action that is no `Action`', (agent) => {
			agent.extractors.action.returns = { $ref: '#/$defs/Info' };
		}],
	])('refuses %s', (_, change) => {
		expect(takesAgent(exampleFiles(({ agent }) => change(agent)).agent)).toBe(false);
	});
});
