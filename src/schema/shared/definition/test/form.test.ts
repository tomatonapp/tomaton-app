import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { readForm } from '../../../../app/app_files.ts';
import { FORM_WITH_EXTRACTORS, FORM_WITHOUT_EXTRACTORS } from '../form.ts';
import { exampleFiles, refusalOf } from '../../../sync/test/making.ts';

const file = 'schema/some.json';
const readWithExtractors = (given: unknown) => readForm({ file, form: FORM_WITH_EXTRACTORS, given });
const readWithoutExtractors = (given: unknown) => readForm({ file, form: FORM_WITHOUT_EXTRACTORS, given });

it('gives the parts of a file as they are', () => {
	const { main, init, agent } = exampleFiles();
	expect(Effect.runSync(readWithExtractors(main))).toEqual(main);
	expect(Effect.runSync(readWithExtractors(agent))).toEqual(agent);
	expect(Effect.runSync(readWithoutExtractors(init))).toEqual(init);
});

it('tells every part that is missing or not taken', () => {
	const { init: { states: _, ...others } } = exampleFiles();
	const { mistakes, ...refusal } = refusalOf(readWithoutExtractors({ ...others, extractors: {}, functions: {}, initialContext: {} }));
	expect(refusal).toEqual({ file });
	expect(mistakes).toHaveLength(4);
	expect(mistakes).toEqual(expect.arrayContaining([
		{ path: 'states', message: 'Missing key' },
		{ path: 'extractors', message: 'Expected no excess property' },
		{ path: 'functions', message: 'Expected no excess property' },
		{ path: 'initialContext', message: 'Expected no excess property' },
	]));
});

it('asks for the extractors where the form has them', () => {
	const { main: { extractors: _, ...others } } = exampleFiles();
	expect(refusalOf(readWithExtractors(others)).mistakes).toEqual([{ path: 'extractors', message: 'Missing key' }]);
});

it.each([null, 5, 'text', []])('refuses a file that is %j', (given) => {
	expect(refusalOf(readWithoutExtractors(given)).file).toBe(file);
});

it('leaves what is inside a part to the tomaton', () => {
	expect(Effect.runSync(readWithExtractors({ ...exampleFiles().main, states: 'none' })).states).toBe('none');
});
