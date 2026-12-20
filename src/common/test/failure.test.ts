/** Why an app is refused, and how it is said. */
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { countedInWords, InvalidApp, invalidAt, invalidFile, messageOfInvalidApp, WHOLE_APP } from '../failure.ts';

describe('invalidFile and invalidAt', () => {
	it('stop with the file and one reason, about the file as a whole or about one place in it', () => {
		expect(Effect.runSync(Effect.flip(invalidFile({ file: 'manifest.json', message: 'is missing' })))).toEqual(
			new InvalidApp({ file: 'manifest.json', reasons: [{ path: '', message: 'is missing' }] }),
		);
		expect(Effect.runSync(Effect.flip(invalidAt({ file: 'metadata/en/display-strings.json', path: 'agents', message: 'has 2 names' }))).reasons).toEqual([{ path: 'agents', message: 'has 2 names' }]);
	});
});

describe('messageOfInvalidApp', () => {
	it('says one reason on the line of its file', () => {
		expect(messageOfInvalidApp(new InvalidApp({ file: 'schema/agents/2.json', reasons: [{ path: '', message: 'is missing' }] }))).toBe('schema/agents/2.json: is missing');
		expect(messageOfInvalidApp(new InvalidApp({ file: 'metadata/en/description.md', reasons: [{ path: 'line 3', message: 'shows a.png' }] }))).toBe('metadata/en/description.md: line 3: shows a.png');
	});

	it('says each of several reasons on a line of its own, under its file', () => {
		const failure = new InvalidApp({
			file: 'manifest.json',
			reasons: [
				{ path: 'agentCount', message: 'Expected an integer' },
				{ path: 'name', message: 'unknown key' },
			],
		});
		expect(messageOfInvalidApp(failure)).toBe('manifest.json:\n  agentCount: Expected an integer\n  name: unknown key');
	});

	it('names the app itself for what is wrong with it as a whole', () => {
		expect(messageOfInvalidApp(new InvalidApp({ file: WHOLE_APP, reasons: [{ path: '', message: 'has 300 files' }] }))).toBe('the app: has 300 files');
	});
});

describe('countedInWords', () => {
	it('says a number of things, with the noun in the plural unless there is one', () => {
		expect(countedInWords({ count: 1, noun: 'agent' })).toBe('1 agent');
		expect(countedInWords({ count: 0, noun: 'name' })).toBe('0 names');
		expect(countedInWords({ count: 3, noun: 'item' })).toBe('3 items');
		expect(countedInWords({ count: 2, noun: 'locale directory', plural: 'locale directories' })).toBe('2 locale directories');
	});
});
