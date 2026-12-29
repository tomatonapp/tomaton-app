import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { bytesOf } from '../../../schema/sync/test/making.ts';
import { pngOf, refusalOrNone } from '../../../test/making.ts';
import { checkDescription, DESCRIPTION_FILE, descriptionFileOf, picturesShownIn } from '../description.ts';
import { APP_LIMITS } from '../../../app/limits.ts';

const FILE = 'metadata/en/description.md';

const filesWith = (text: string) =>
	new Map([
		[FILE, bytesOf(text)],
		['metadata/images/stage.png', pngOf({ width: 10, height: 10 })],
		['metadata/images/score-2.png', pngOf({ width: 10, height: 10 })],
	]);
const WITH_TWO_PICTURES = '# Rules\n\n![The stage at the start](images/stage.png)\n\nThen:\n\n  ![How a scene is scored](images/score-2.png)  \r\n';
const refusalFor = (text: string) => refusalOrNone(checkDescription({ files: filesWith(text), directory: 'en' }));

describe('DESCRIPTION_FILE', () => {
	it('is where the description of a locale directory is', () => {
		expect(DESCRIPTION_FILE.exec(FILE)?.[1]).toBe('en');
	});
});

describe('checkDescription', () => {
	it('takes a description with no pictures, and gives nothing', () => {
		expect(Effect.runSync(checkDescription({ files: filesWith('# Rules\n\nThrow, then score.\n'), directory: 'en' }))).toBeUndefined();
	});

	it('takes pictures each on a line of its own with words for someone who cannot see it', () => {
		expect(refusalFor(WITH_TWO_PICTURES)).toBeUndefined();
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
		expect(refusal?.mistakes[0]?.path).toBe('line 3');
		expect(refusal?.mistakes[0]?.message).toMatch(/^shows something as a description may not: a picture is shown on a line of its own as !\[what it shows\]\(images\/<name>\.png\)/);
	});

	it('refuses a picture with no words for someone who cannot see it', () => {
		expect(refusalFor('![ ](images/stage.png)')?.mistakes).toEqual([
			{ path: 'line 1', message: 'shows images/stage.png with no words for someone who cannot see it: a picture is shown on a line of its own as ![what it shows](images/<name>.png), a PNG of metadata/images/' },
		]);
	});

	it('refuses a picture the app does not have', () => {
		expect(refusalFor('![The lake](images/lake.png)')?.mistakes).toEqual([{ path: 'line 1', message: 'shows images/lake.png, which the app does not have (metadata/images/lake.png)' }]);
	});

	it(`refuses a description of more than ${APP_LIMITS.description.maxBytes} bytes, or not in UTF-8`, () => {
		expect(refusalFor('x'.repeat(APP_LIMITS.description.maxBytes + 1))?.mistakes[0]?.message).toMatch(/may take at most 64 KB$/);
		expect(refusalOrNone(checkDescription({ files: new Map([[FILE, new Uint8Array([0xff])]]), directory: 'en' }))?.mistakes[0]?.message).toBe('is not text in UTF-8');
	});

	it('refuses a locale directory with no description', () => {
		expect(refusalOrNone(checkDescription({ files: new Map(), directory: 'en' }))).toEqual({ file: FILE, mistakes: [{ path: '', message: 'is missing' }] });
	});
});

describe('picturesShownIn', () => {
	it('gives none for descriptions with no pictures', () => {
		expect(picturesShownIn(filesWith('# Rules\n'))).toEqual(new Set());
	});

	it('gives the file of each picture a description shows, in every locale directory, once each', () => {
		const files = new Map([...filesWith(WITH_TWO_PICTURES), ['metadata/ja/description.md', bytesOf('![舞台](images/stage.png)\n![点](images/score-ja.png)\n')] as const]);
		expect(picturesShownIn(files)).toEqual(new Set(['metadata/images/stage.png', 'metadata/images/score-2.png', 'metadata/images/score-ja.png']));
	});

	it('refuses nothing, and passes over a line that is not a picture as a description may show one', () => {
		expect(picturesShownIn(filesWith('See ![the stage](images/stage.png) here.\n![The stage](https://example.com/stage.png)\n'))).toEqual(new Set());
	});
});

it('gives where the description of a locale directory is', () => {
	expect(DESCRIPTION_FILE.exec(descriptionFileOf('ja'))?.[1]).toBe('ja');
});
