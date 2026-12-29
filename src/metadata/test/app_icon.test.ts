import { describe, expect, it } from 'vitest';
import { APP_LIMITS } from '../../app/limits.ts';
import { bytesOf } from '../../schema/sync/test/making.ts';
import { changedApp, pngOf, refusalOrNone } from '../../test/making.ts';
import { checkAppIcon, APP_ICON_FILE } from '../app_icon.ts';

const { maxBytes, maxSide } = APP_LIMITS.appIcon;

describe('checkAppIcon', () => {
	it(`takes a square PNG of at most ${maxSide} pixels a side and ${maxBytes} bytes`, () => {
		expect(APP_ICON_FILE).toBe('metadata/app-icon.png');
		expect(refusalOrNone(checkAppIcon(changedApp()))).toBeUndefined();
		expect(refusalOrNone(checkAppIcon(changedApp({ [APP_ICON_FILE]: pngOf({ width: maxSide, height: maxSide, padding: maxBytes - 33 }) })))).toBeUndefined();
	});

	it('refuses an app without it', () => {
		expect(refusalOrNone(checkAppIcon(changedApp({ [APP_ICON_FILE]: undefined })))).toEqual({ file: APP_ICON_FILE, mistakes: [{ path: '', message: 'is missing' }] });
	});

	it.each([
		['one that is not square', pngOf({ width: 256, height: 128 }), "is 256 by 128 pixels, and the app's icon is square, at most 256 a side"],
		['a larger one', pngOf({ width: 512, height: 512 }), "is 512 by 512 pixels, and the app's icon is square, at most 256 a side"],
		['a larger file', pngOf({ width: 64, height: 64, padding: maxBytes }), `takes ${maxBytes + 33} bytes, and may take at most 64 KB`],
		['an SVG', bytesOf('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'is not a PNG: it does not start with the signature and header every PNG starts with'],
	])('refuses %s', (_label, bytes, message) => {
		expect(refusalOrNone(checkAppIcon(changedApp({ [APP_ICON_FILE]: bytes })))).toEqual({ file: APP_ICON_FILE, mistakes: [{ path: '', message }] });
	});
});
