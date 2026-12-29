import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { countedInWords, ensureNoMistakes, InvalidApp, invalidAt, invalidFile, messageOfInvalidApp, mistakesFromIssue, WHOLE_APP } from '../failure.ts';

it('refuses a file with every mistake, and lets one without any be', () => {
	const mistakes = [{ path: 'context', message: 'one' }, { path: 'states.start', message: 'two' }] as const;
	expect(Effect.runSync(Effect.flip(ensureNoMistakes({ file: 'schema/main.json', mistakes })))).toEqual(new InvalidApp({ file: 'schema/main.json', mistakes }));
	expect(Effect.runSync(ensureNoMistakes({ file: 'schema/main.json', mistakes: [] }))).toBeUndefined();
});

it('refuses a file for one mistake, in it as a whole or at one place', () => {
	const file = 'manifest.json';
	expect(Effect.runSync(Effect.flip(invalidFile({ file, message: 'is missing' })))).toEqual(new InvalidApp({ file, mistakes: [{ path: '', message: 'is missing' }] }));
	expect(Effect.runSync(Effect.flip(invalidAt({ file, path: 'actors', message: 'are none' })))).toEqual(new InvalidApp({ file, mistakes: [{ path: 'actors', message: 'are none' }] }));
});

it('gives what a schema found wrong at its place, in the words of the schema', () => {
	const form = Schema.Struct({ names: Schema.Array(Schema.String), left: Schema.Int });
	const { issue } = Effect.runSync(Effect.flip(Schema.decodeUnknownEffect(form, { onExcessProperty: 'error', errors: 'all' })({ names: ['one', 2], more: 0 })));
	expect(mistakesFromIssue(issue)).toEqual([
		{ path: 'more', message: 'Expected no excess property' },
		{ path: 'names.1', message: 'Expected string' },
		{ path: 'left', message: 'Missing key' },
	]);
});

it('says a number of things, with the noun in the plural unless there is one', () => {
	expect([0, 1, 3].map((count) => countedInWords({ count, noun: 'agent' }))).toEqual(['0 agents', '1 agent', '3 agents']);
});

describe('messageOfInvalidApp', () => {
	it('says the file and its one mistake on a line, with its place unless it is of the whole file', () => {
		expect(messageOfInvalidApp(new InvalidApp({ file: 'schema/init.json', mistakes: [{ path: '', message: 'is missing' }] }))).toBe('schema/init.json: is missing');
		expect(messageOfInvalidApp(new InvalidApp({ file: 'manifest.json', mistakes: [{ path: 'actors', message: 'are none' }] }))).toBe('manifest.json: actors: are none');
		expect(messageOfInvalidApp(new InvalidApp({ file: WHOLE_APP, mistakes: [{ path: '', message: 'is too large' }] }))).toBe('the app: is too large');
	});

	it('says the file and then each of several mistakes on a line of its own', () => {
		const mistakes = [{ path: '', message: 'one' }, { path: 'actors.min', message: 'two' }] as const;
		expect(messageOfInvalidApp(new InvalidApp({ file: 'manifest.json', mistakes }))).toBe('manifest.json:\n  one\n  actors.min: two');
	});
});
