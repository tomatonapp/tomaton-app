/** The validator of `metadata/images/<name>.png`: how many, each shown by a description, each a PNG small enough. */
import { describe, expect, it } from 'vitest';
import { bytesOf, changedApp, pngOf, refusalOf, validApp } from '../../../../test/test_app.ts';
import { checkPictures, PICTURE_FILE } from '../picture.ts';
import { APP_LIMITS } from '../../../../limits.ts';

const SHOWN = new Set(['metadata/images/table.png', 'metadata/images/table-ja.png']);
const FILE = 'metadata/images/table.png';

const picturesRefusalOf = ({ changes = {}, shown = SHOWN }: { readonly changes?: Parameters<typeof changedApp>[0]; readonly shown?: ReadonlySet<string> }) =>
	refusalOf(checkPictures({ files: changedApp(changes), shown }));

describe('PICTURE_FILE', () => {
	it('is where a picture is: a PNG of metadata/images/ named with a-z, 0-9 and -', () => {
		expect(['metadata/images/stage.png', 'metadata/images/stage-ja-2.png'].every((file) => PICTURE_FILE.test(file))).toBe(true);
		expect(['metadata/images/Stage.png', 'metadata/images/stage.svg', 'metadata/images/a/stage.png', 'metadata/images/stage_1.png'].some((file) => PICTURE_FILE.test(file))).toBe(false);
	});
});

describe('checkPictures', () => {
	it('takes pictures each shown by a description, each a PNG small enough', () => {
		expect(refusalOf(checkPictures({ files: validApp(), shown: SHOWN }))).toBeUndefined();
	});

	it(`takes a PNG of at most ${APP_LIMITS.pictures.maxSide} pixels a side and ${APP_LIMITS.pictures.maxBytes} bytes`, () => {
		expect(picturesRefusalOf({ changes: { [FILE]: pngOf({ width: APP_LIMITS.pictures.maxSide, height: 1, padding: APP_LIMITS.pictures.maxBytes - 33 }) } })).toBeUndefined();
	});

	it(`refuses more than ${APP_LIMITS.pictures.maxCount} pictures`, () => {
		const extra = Object.fromEntries(Array.from({ length: APP_LIMITS.pictures.maxCount - 1 }, (_, number) => [`metadata/images/extra-${number}.png`, pngOf({ width: 1, height: 1 })]));
		expect(picturesRefusalOf({ changes: extra })).toEqual({ file: 'metadata/images/', reasons: [{ path: '', message: `holds ${APP_LIMITS.pictures.maxCount + 1} pictures, and may hold at most ${APP_LIMITS.pictures.maxCount}` }] });
	});

	it('refuses a picture that no description shows', () => {
		expect(picturesRefusalOf({ shown: new Set([FILE]) })).toEqual({
			file: 'metadata/images/table-ja.png',
			reasons: [{ path: '', message: 'is shown by no description: a picture is in the app only when a description shows it' }],
		});
	});

	it('refuses a picture that is not a PNG', () => {
		expect(picturesRefusalOf({ changes: { [FILE]: bytesOf('<svg/>') } })?.reasons[0]?.message).toMatch(/^is not a PNG/);
	});

	it('refuses a larger side, which is what stops a small file that unfolds to a huge picture', () => {
		expect(picturesRefusalOf({ changes: { [FILE]: pngOf({ width: 100, height: APP_LIMITS.pictures.maxSide + 1 }) } })?.reasons[0]?.message).toBe(
			`is 100 by ${APP_LIMITS.pictures.maxSide + 1} pixels, and may be at most ${APP_LIMITS.pictures.maxSide} a side`,
		);
	});

	it('refuses a larger file', () => {
		expect(picturesRefusalOf({ changes: { [FILE]: pngOf({ width: 10, height: 10, padding: APP_LIMITS.pictures.maxBytes }) } })?.reasons[0]?.message).toBe(
			`takes ${APP_LIMITS.pictures.maxBytes + 33} bytes, and may take at most 512 KB`,
		);
	});
});
