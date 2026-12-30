import { expect, it } from 'vitest';
import { exampleDefinitions } from '../../schema/async/test/making.ts';
import { actionTextOf, headerOf, joinParts, stringsTextOf, viewTextOf } from '../shared_frontend_types.ts';

const appStringsFile = 'metadata/en/app-strings.json';
const { main } = exampleDefinitions();

it('says first where the file was generated from, and last the rules a frontend keeps', () => {
	const lines = headerOf({ appStringsFile, rules: ['One rule is', 'to be kept.'] }).split('\n');
	expect(lines[0]).toBe('// Generated from schema/main.json and metadata/en/app-strings.json by tomaton-app-types. Do not edit.');
	expect(lines.slice(-2)).toEqual(['// One rule is', '// to be kept.']);
});

it("writes the app's view, its action and its strings, each as a type", () => {
	expect(viewTextOf(main)).toContain('export type View = {\n\treadonly places: ReadonlyArray<number>;\n\treadonly lantern: number;');
	expect(actionTextOf(main)).toContain('export type TomatonAction = {');
	expect(stringsTextOf({ appStrings: { left: 'left' }, appStringsFile })).toContain('export type Strings = {\n\treadonly left: string;\n};');
	expect(stringsTextOf({ appStrings: undefined, appStringsFile })).toContain('(the app has none)');
});

it('puts a line between the parts, and a newline at the end', () => {
	expect(joinParts(['one', 'two'])).toBe('one\n\ntwo\n');
});
