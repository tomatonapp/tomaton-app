/** The layout of an app as a whole: the count, the total size, every path the place of a type of file, and the files every app has. */
import { describe, expect, it } from 'vitest';
import { WHOLE_APP } from '../common/failure.ts';
import { checkLayout, REQUIRED_FILES } from '../layout.ts';
import { bytesOf, changedApp, refusalOf, validApp } from './test_app.ts';
import { APP_LIMITS } from '../limits.ts';

const layoutRefusalOf = (changes: Parameters<typeof changedApp>[0]) => refusalOf(checkLayout(changedApp(changes)));
const messageOf = (changes: Parameters<typeof changedApp>[0]) => layoutRefusalOf(changes)?.reasons[0]?.message;

describe('checkLayout', () => {
	it('takes an app whose every file has a place', () => {
		expect(refusalOf(checkLayout(validApp()))).toBeUndefined();
	});

	it(`refuses more than ${APP_LIMITS.wholeApp.maxFiles} files`, () => {
		const extra = Object.fromEntries(Array.from({ length: APP_LIMITS.wholeApp.maxFiles }, (_, number) => [`schema/agents/${number + 2}.json`, bytesOf('{}')]));
		expect(layoutRefusalOf(extra)).toEqual({ file: WHOLE_APP, reasons: [{ path: '', message: `has ${APP_LIMITS.wholeApp.maxFiles + validApp().size} files, and may have at most ${APP_LIMITS.wholeApp.maxFiles}` }] });
	});

	it('refuses files that take more than 10 MB together', () => {
		const half = new Uint8Array(APP_LIMITS.wholeApp.maxBytes / 2);
		expect(layoutRefusalOf({ 'frontend/script.js': half, 'frontend/styles.css': half })?.file).toBe(WHOLE_APP);
		expect(messageOf({ 'frontend/script.js': half, 'frontend/styles.css': half })).toMatch(/may take at most 10 MB$/);
	});

	it.each([
		['README.md', 'an app holds manifest.json'],
		['fe/view/main.tsx', 'an app holds manifest.json'],
		['schema/tomaton-src.ts', 'schema/ holds tomaton.json'],
		['schema/agents/taker.json', 'schema/ holds tomaton.json'],
		['schema/agents/01.json', 'schema/ holds tomaton.json'],
		['metadata/description.md', 'metadata/ holds'],
		['metadata/en-GB/description.md', 'metadata/ holds'],
		['metadata/en/notes.md', 'metadata/ holds'],
		['metadata/images/Stage.png', 'metadata/ holds'],
		['metadata/images/stage.svg', 'metadata/ holds'],
		['metadata/agent-icons/taker.png', 'metadata/ holds'],
		['frontend/assets/stage.png', 'frontend/ holds script.js and styles.css'],
		['/manifest.json', 'an app holds manifest.json'],
		['manifestxjson', 'an app holds manifest.json'],
		['schema/tomatonxjson', 'schema/ holds tomaton.json'],
		['frontend/script-js', 'frontend/ holds script.js and styles.css'],
		['frontend/script.js.map', 'frontend/ holds script.js and styles.css'],
		['schema/../manifest.json', 'schema/ holds tomaton.json'],
	])('refuses %s, which has no place in an app, saying what may be there', (file, says) => {
		const refusal = layoutRefusalOf({ [file]: bytesOf('') });
		expect(refusal?.file).toBe(file);
		expect(refusal?.reasons[0]?.message).toContain(`has no place in an app: ${says}`);
	});

	it.each(REQUIRED_FILES)('refuses an app without %s', (file) => {
		expect(layoutRefusalOf({ [file]: undefined })).toEqual({ file, reasons: [{ path: '', message: 'is missing: every app has it' }] });
	});
});
