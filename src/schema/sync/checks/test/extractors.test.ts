import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { checkExtractors } from '../../../shared/checks/extractors.ts';
import { AGENT_EXTRACTORS, MAIN_EXTRACTORS } from '../extractors.ts';
import { AGENT_FILE, as, exampleDefinitions, type Files, refusalOf } from '../../test/making.ts';

const mainFile = 'schema/main.json';
const checkMain = (change?: (files: Files) => void) => checkExtractors({ file: mainFile, requiredFields: MAIN_EXTRACTORS, definition: exampleDefinitions(change).main });
const checkAgent = (change?: (files: Files) => void) => checkExtractors({ file: AGENT_FILE, requiredFields: AGENT_EXTRACTORS, definition: exampleDefinitions(change).agent });

it('takes the seven of main.json, and the one of an agent', () => {
	expect(Effect.runSync(checkMain())).toBeUndefined();
	expect(Effect.runSync(checkAgent())).toBeUndefined();
});

it('refuses one that is left out, and one too many', () => {
	expect(refusalOf(checkMain(({ main }) => {
		main.extractors.more = main.extractors.result;
		delete main.extractors.result;
	}))).toEqual({
		file: mainFile,
		mistakes: [{ path: 'extractors.result', message: 'is missing' }, { path: 'extractors.more', message: 'is not taken here' }],
	});
});

it('refuses an extractor `refusal`, since the rules take every action', () => {
	expect(refusalOf(checkMain(({ main }) => {
		main.extractors.refusal = { ...as('""'), returns: { type: 'string' } };
	}))).toEqual({ file: mainFile, mistakes: [{ path: 'extractors.refusal', message: 'is not taken here' }] });
});

it.each([
	['activeActors', '{ "type": "array", "items": { "type": "integer" } }'],
	['info', '{ "$ref": "#/$defs/Info" }'],
	['views', '{ "type": "array", "items": { "type": "array", "items": { "$ref": "#/$defs/View" } } }'],
	['audienceViews', '{ "type": "array", "items": { "$ref": "#/$defs/View" } }'],
	['revealedViews', '{ "type": "array", "items": { "$ref": "#/$defs/View" } }'],
	['isOver', '{ "type": "boolean" }'],
	['result', '{ "type": "array", "items": { "type": "integer" } }'],
])('refuses %s with another type', (name, inWords) => {
	expect(refusalOf(checkMain(({ main }) => {
		main.extractors[name] = { ...as('1.5'), returns: { type: 'number' } };
	}))).toEqual({ file: mainFile, mistakes: [{ path: `extractors.${name}.returns`, message: `must be ${inWords}` }] });
});

it('refuses the views of one viewer in place of those of everyone', () => {
	expect(refusalOf(checkMain(({ main: { extractors } }) => {
		extractors.views = extractors.audienceViews;
		delete extractors.audienceViews;
	}))).toEqual({
		file: mainFile,
		mistakes: [
			{ path: 'extractors.views.returns', message: 'must be { "type": "array", "items": { "type": "array", "items": { "$ref": "#/$defs/View" } } }' },
			{ path: 'extractors.audienceViews', message: 'is missing' },
		],
	});
});

it('refuses an app without the revealed views, which one that has none gives as an empty list', () => {
	expect(refusalOf(checkMain(({ main }) => {
		delete main.extractors.revealedViews;
	}))).toEqual({ file: mainFile, mistakes: [{ path: 'extractors.revealedViews', message: 'is missing' }] });
});

it('refuses an info by the name of the view, though their fields are the same', () => {
	expect(refusalOf(checkMain(({ main }) => {
		main.extractors.info = { ...as('View(ctx.stones, ctx.current)', 'ctx', 'View'), returns: { $ref: '#/$defs/View' } };
	})).mistakes).toEqual([{ path: 'extractors.info.returns', message: 'must be { "$ref": "#/$defs/Info" }' }]);
});

it('refuses an agent that gives its action under another name', () => {
	expect(refusalOf(checkAgent(({ agent }) => {
		agent.extractors = { getAction: agent.extractors.action };
	}))).toEqual({
		file: AGENT_FILE,
		mistakes: [{ path: 'extractors.action', message: 'is missing' }, { path: 'extractors.getAction', message: 'is not taken here' }],
	});
});

it('refuses an agent whose action is of a type of another name', () => {
	expect(refusalOf(checkAgent(({ agent }) => {
		agent.$defs.Take = agent.$defs.Action;
		agent.extractors.action = { ...as('Take(ctx.count)', 'ctx', 'Take'), returns: { $ref: '#/$defs/Take' } };
	}))).toEqual({ file: AGENT_FILE, mistakes: [{ path: 'extractors.action.returns', message: 'must be { "$ref": "#/$defs/Action" }' }] });
});
