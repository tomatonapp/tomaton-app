import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { checkExtractors } from '../../../shared/checks/extractors.ts';
import { AGENT_FILE, as, exampleDefinitions, type Files, refusalOf } from '../../test/making.ts';
import { AGENT_EXTRACTORS, MAIN_EXTRACTORS } from '../extractors.ts';

const mainFile = 'schema/main.json';
const checkMain = (change?: (files: Files) => void) => checkExtractors({ file: mainFile, requiredFields: MAIN_EXTRACTORS, definition: exampleDefinitions(change).main });
const checkAgent = (change?: (files: Files) => void) => checkExtractors({ file: AGENT_FILE, requiredFields: AGENT_EXTRACTORS, definition: exampleDefinitions(change).agent });

it('takes those of the example, and the one of an agent', () => {
	expect(Effect.runSync(checkMain())).toBeUndefined();
	expect(Effect.runSync(checkAgent())).toBeUndefined();
});

it.each(['views', 'audienceView', 'revealedView', 'isOver', 'result'])('refuses a main.json without `%s`', (name) => {
	expect(refusalOf(checkMain(({ main }) => {
		delete main.extractors[name];
	}))).toEqual({ file: mainFile, mistakes: [{ path: `extractors.${name}`, message: 'is missing' }] });
});

it.each([
	['views', '{ "type": "array", "items": { "$ref": "#/$defs/View" } }'],
	['audienceView', '{ "$ref": "#/$defs/View" }'],
	['revealedView', '{ "$ref": "#/$defs/View" }'],
	['isOver', '{ "type": "boolean" }'],
	['result', '{ "type": "array", "items": { "type": "integer" } }'],
])('refuses %s with another type', (name, inWords) => {
	expect(refusalOf(checkMain(({ main }) => {
		main.extractors[name] = { ...as('1.5'), returns: { type: 'number' } };
	}))).toEqual({ file: mainFile, mistakes: [{ path: `extractors.${name}.returns`, message: `must be ${inWords}` }] });
});

it('refuses `views` that give a list for each actor', () => {
	expect(refusalOf(checkMain(({ main: { extractors } }) => {
		extractors.views = { ...as('[ctx.scores]', 'ctx'), returns: { type: 'array', items: { type: 'array', items: { type: 'integer' } } } };
	})).mistakes).toEqual([{ path: 'extractors.views.returns', message: 'must be { "type": "array", "items": { "$ref": "#/$defs/View" } }' }]);
});

it.each(['activeActors', 'info', 'audienceViews', 'revealedViews'])('refuses `%s`, which only a sync app has', (name) => {
	expect(refusalOf(checkMain(({ main }) => {
		main.extractors[name] = main.extractors.result;
	}))).toEqual({ file: mainFile, mistakes: [{ path: `extractors.${name}`, message: 'is not taken here' }] });
});

it('refuses an agent that gives its action under another name', () => {
	expect(refusalOf(checkAgent(({ agent }) => {
		agent.extractors = { getAction: agent.extractors.action };
	})).mistakes).toEqual([{ path: 'extractors.action', message: 'is missing' }, { path: 'extractors.getAction', message: 'is not taken here' }]);
});
