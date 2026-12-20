/** The validator of `metadata/<directory>/description.md`, and the pictures it shows. */
import { describe, expect, it } from 'vitest';
import { bytesOf, pngOf, refusalOf, valueOf } from '../../../../test/test_app.ts';
import { DESCRIPTION_FILE, descriptionFileOf, readDescription } from '../description.ts';
import { APP_LIMITS } from '../../../../limits.ts';

const FILE = 'metadata/en/description.md';

const filesWith = (text: string) =>
	new Map([
		[FILE, bytesOf(text)],
		['metadata/images/stage.png', pngOf({ width: 10, height: 10 })],
		['metadata/images/score-2.png', pngOf({ width: 10, height: 10 })],
	]);
const descriptionOf = (text: string) => valueOf(readDescription({ files: filesWith(text), directory: 'en' }));
const refusalFor = (text: string) => refusalOf(readDescription({ files: filesWith(text), directory: 'en' }));

describe('DESCRIPTION_FILE and descriptionFileOf', () => {
	it('are where the description of a locale directory is', () => {
		expect(descriptionFileOf('en')).toBe(FILE);
		expect(DESCRIPTION_FILE.exec(FILE)?.[1]).toBe('en');
	});
});

describe('readDescription', () => {
	it('reads a description with no pictures', () => {
		expect(descriptionOf('# Rules\n\nThrow, then score.\n')).toEqual({ text: '# Rules\n\nThrow, then score.\n', pictures: [] });
	});

	it('gives the file of each picture it shows, in order, each on a line of its own with words for someone who cannot see it', () => {
		const text = '# Rules\n\n![The stage at the start](images/stage.png)\n\nThen:\n\n  ![How a scene is scored](images/score-2.png)  \r\n';
		expect(descriptionOf(text).pictures).toEqual(['metadata/images/stage.png', 'metadata/images/score-2.png']);
	});

	it.each([
		['an address of another site', '![The stage](https://example.com/stage.png)'],
		['a picture in another folder', '![The stage](../images/stage.png)'],
		['a picture that is not a PNG', '![The stage](images/stage.svg)'],
		['a picture named with a path that leaves images/', '![The stage](images/../manifest.json)'],
		['a picture with words around it', 'See ![the stage](images/stage.png) here.'],
		['two pictures on one line', '![The stage](images/stage.png)![The score](images/score-2.png)'],
		['a picture named by a reference', '![The stage][stage]'],
		['a picture with a title', '![The stage](images/stage.png "Stage")'],
	])('refuses %s, saying on which line', (_label, line) => {
		const refusal = refusalFor(`# Rules\n\n${line}\n`);
		expect(refusal?.file).toBe(FILE);
		expect(refusal?.reasons[0]?.path).toBe('line 3');
		expect(refusal?.reasons[0]?.message).toMatch(/^shows something as a description may not: a picture is shown on a line of its own as !\[what it shows\]\(images\/<name>\.png\)/);
	});

	it('refuses a picture with no words for someone who cannot see it', () => {
		expect(refusalFor('![ ](images/stage.png)')?.reasons).toEqual([
			{ path: 'line 1', message: 'shows images/stage.png with no words for someone who cannot see it: a picture is shown on a line of its own as ![what it shows](images/<name>.png), a PNG of metadata/images/' },
		]);
	});

	it('refuses a picture the app does not have', () => {
		expect(refusalFor('![The lake](images/lake.png)')?.reasons).toEqual([{ path: 'line 1', message: 'shows images/lake.png, which the app does not have (metadata/images/lake.png)' }]);
	});

	it(`refuses a description of more than ${APP_LIMITS.description.maxBytes} bytes, or not in UTF-8`, () => {
		expect(refusalFor('x'.repeat(APP_LIMITS.description.maxBytes + 1))?.reasons[0]?.message).toMatch(/may take at most 64 KB$/);
		expect(refusalOf(readDescription({ files: new Map([[FILE, new Uint8Array([0xff])]]), directory: 'en' }))?.reasons[0]?.message).toBe('is not text in UTF-8');
	});

	it('refuses a locale directory with no description', () => {
		expect(refusalOf(readDescription({ files: new Map(), directory: 'en' }))).toEqual({ file: FILE, reasons: [{ path: '', message: 'is missing' }] });
	});
});
