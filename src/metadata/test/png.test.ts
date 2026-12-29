import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { bytesOf } from '../../schema/sync/test/making.ts';
import { pngOf, refusalOrNone } from '../../test/making.ts';
import { checkSquarePngFile, pixelsInWords, readPngSize } from '../png.ts';

const FILE = 'metadata/images/stage.png';

describe('readPngSize', () => {
	it('reads the width and height the header says', () => {
		expect(Effect.runSync(readPngSize({ file: FILE, bytes: pngOf({ width: 640, height: 480 }) }))).toEqual({ width: 640, height: 480 });
		expect(Effect.runSync(readPngSize({ file: FILE, bytes: pngOf({ width: 0x1_0000, height: 3 }) }))).toEqual({ width: 0x1_0000, height: 3 });
	});

	it('reads it from bytes that are part of a larger buffer', () => {
		const larger = new Uint8Array(100);
		larger.set(pngOf({ width: 7, height: 9 }), 10);
		expect(Effect.runSync(readPngSize({ file: FILE, bytes: larger.subarray(10, 43) }))).toEqual({ width: 7, height: 9 });
	});

	it.each([
		['an SVG', bytesOf('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
		['a JPEG', new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(40).fill(0)])],
		['a PNG cut short', pngOf({ width: 1, height: 1 }).subarray(0, 20)],
		['a PNG whose first chunk is not its header', pngOf({ width: 1, height: 1 }).map((byte, index) => (index === 12 ? 0x41 : byte))],
	])('refuses %s', (_label, bytes) => {
		expect(refusalOrNone(readPngSize({ file: FILE, bytes }))).toEqual({ file: FILE, mistakes: [{ path: '', message: 'is not a PNG: it does not start with the signature and header every PNG starts with' }] });
	});

	it('refuses a PNG with a side of no pixels', () => {
		expect(refusalOrNone(readPngSize({ file: FILE, bytes: pngOf({ width: 0, height: 10 }) }))?.mistakes[0]?.message).toBe('is a PNG of 0 by 10 pixels, which has no picture');
	});
});

describe('pixelsInWords', () => {
	it("says a picture's size", () => {
		expect(pixelsInWords({ width: 640, height: 480 })).toBe('640 by 480 pixels');
	});
});

describe('checkSquarePngFile', () => {
	const ICON = 'metadata/app-icon.png';
	const squareRefusalOf = (bytes: Uint8Array) => refusalOrNone(checkSquarePngFile({ files: new Map([[ICON, bytes]]), file: ICON, maxBytes: 100, maxSide: 64, whatItIs: "the app's icon" }));

	it('takes a square PNG of at most the side and the size given', () => {
		expect(squareRefusalOf(pngOf({ width: 64, height: 64, padding: 100 - 33 }))).toBeUndefined();
	});

	it.each([
		['one that is not square', pngOf({ width: 64, height: 32 }), "is 64 by 32 pixels, and the app's icon is square, at most 64 a side"],
		['a larger one', pngOf({ width: 65, height: 65 }), "is 65 by 65 pixels, and the app's icon is square, at most 64 a side"],
		['a larger file', pngOf({ width: 8, height: 8, padding: 100 }), 'takes 133 bytes, and may take at most 100 bytes'],
	])('refuses %s, naming what it is', (_label, bytes, message) => {
		expect(squareRefusalOf(bytes)).toEqual({ file: ICON, mistakes: [{ path: '', message }] });
	});

	it('refuses a file that is not a PNG, or is missing', () => {
		expect(squareRefusalOf(bytesOf('<svg/>'))?.mistakes[0]?.message).toMatch(/^is not a PNG/);
		expect(refusalOrNone(checkSquarePngFile({ files: new Map(), file: ICON, maxBytes: 100, maxSide: 64, whatItIs: "the app's icon" }))?.mistakes).toEqual([{ path: '', message: 'is missing' }]);
	});
});
