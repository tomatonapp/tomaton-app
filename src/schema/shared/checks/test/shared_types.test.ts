import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { checkSharedContext, checkSharedObjects } from '../shared_types.ts';
import { addField, AGENT_FILE, AGENT_INIT_FILE, as, exampleDefinitions, type Files, refusalOf } from '../../../sync/test/making.ts';

const checkInit = (change?: (files: Files) => void) => {
	const { init, main } = exampleDefinitions(change);
	return checkSharedContext({ file: 'schema/init.json', definition: init, heldTo: { file: 'schema/main.json', definition: main } });
};
const checkAgentInit = (change?: (files: Files) => void) => {
	const { agentInit, agent } = exampleDefinitions(change);
	return checkSharedContext({ file: AGENT_INIT_FILE, definition: agentInit, heldTo: { file: AGENT_FILE, definition: agent } });
};
const checkAgent = (change?: (files: Files) => void) => {
	const { agent, main } = exampleDefinitions(change);
	return checkSharedObjects({ file: AGENT_FILE, definition: agent, main });
};
const reversed = (object: object) => Object.fromEntries(Object.entries(object).reverse());
const NOT_WHAT_MAIN_HAS = 'is not what schema/main.json has';

/** Rules that build no `View`, so that its fields may be in any order. */
const withoutBuilding = ({ init, main }: Files): void => {
	init.states = { start: { assigns: [], next: as('to.final', 'to') } };
	main.states = init.states;
	main.extractors = {};
};

it('lets each file have objects of its own, and does not count the order of the keys', () => {
	expect(Effect.runSync(checkInit(({ init, main }) => {
		init.context = reversed(init.context);
		main.$defs = reversed(main.$defs);
	}))).toBeUndefined();
});

it('does not count descriptions, of the context, of an object or of a field, in one file alone', () => {
	const describe = (files: Files): void => {
		files.main.context.description = 'The pile';
		files.main.context.properties.stones.description = 'How many are left';
		files.main.$defs.View.description = 'What everyone sees';
		files.main.$defs.Action.description = 'How many to take';
		files.main.$defs.Action.properties.count.description = 'From 1 to 3';
	};
	expect(Effect.runSync(checkInit(describe))).toBeUndefined();
	expect(Effect.runSync(checkAgent(describe))).toBeUndefined();
});

it('counts a field that is named `description`', () => {
	expect(refusalOf(checkAgent(({ main }) => addField({ object: main.$defs.Action, name: 'description', type: { type: 'string' } })))).toEqual({
		file: AGENT_FILE,
		mistakes: [{ path: '$defs.Action', message: NOT_WHAT_MAIN_HAS }],
	});
});

it('refuses a context that is not the same', () => {
	expect(refusalOf(checkInit(({ main }) => addField({ object: main.context, name: 'more', type: { type: 'integer' } })))).toEqual({
		file: 'schema/init.json',
		mistakes: [{ path: 'context', message: NOT_WHAT_MAIN_HAS }],
	});
});

it('refuses an object that both have and declare in two ways', () => {
	expect(refusalOf(checkInit(({ init }) => {
		init.$defs.Action = { type: 'object', properties: { count: { type: 'string' } }, required: ['count'], additionalProperties: false };
	}))).toEqual({
		file: 'schema/init.json',
		mistakes: [{ path: '$defs.Action', message: NOT_WHAT_MAIN_HAS }],
	});
});

it('counts the order of the fields, in which an object is built, and tells every mistake', () => {
	expect(refusalOf(checkInit((files) => {
		withoutBuilding(files);
		for (const object of [files.init.context, files.init.$defs.View]) {
			object.properties = reversed(object.properties);
			object.required.reverse();
		}
	}))).toEqual({
		file: 'schema/init.json',
		mistakes: [{ path: 'context', message: NOT_WHAT_MAIN_HAS }, { path: '$defs.View', message: NOT_WHAT_MAIN_HAS }],
	});
});

it("holds an agent's init.json to its agent.json", () => {
	expect(Effect.runSync(checkAgentInit())).toBeUndefined();
	expect(refusalOf(checkAgentInit(({ agentInit }) => {
		addField({ object: agentInit.context, name: 'more', type: { type: 'integer' } });
		agentInit.$defs.Info = agentInit.$defs.Config;
	}))).toEqual({
		file: AGENT_INIT_FILE,
		mistakes: [{ path: 'context', message: `is not what ${AGENT_FILE} has` }, { path: '$defs.Info', message: `is not what ${AGENT_FILE} has` }],
	});
});

it('lets an agent have a context and objects of its own', () => {
	expect(Effect.runSync(checkAgent(({ agent }) => {
		agent.$defs.Seen = agent.$defs.Info;
		addField({ object: agent.context, name: 'seen', type: { type: 'array', items: { $ref: '#/$defs/Seen' } } });
	}))).toBeUndefined();
});

it('refuses an agent whose action and info are not those of main.json', () => {
	expect(refusalOf(checkAgent(({ main }) => {
		addField({ object: main.$defs.Action, name: 'more', type: { type: 'integer' } });
		main.$defs.Info = { type: 'object', properties: { stones: { type: 'integer' } }, required: ['stones'], additionalProperties: false };
		Object.assign(main.extractors.info, as('Info(ctx.stones)', 'ctx', 'Info'));
	}))).toEqual({
		file: AGENT_FILE,
		mistakes: [{ path: '$defs.Action', message: NOT_WHAT_MAIN_HAS }, { path: '$defs.Info', message: NOT_WHAT_MAIN_HAS }],
	});
});
