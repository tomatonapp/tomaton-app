/** Every limit an app is checked against, in one place. */
import { describe, expect, it } from 'vitest';
import { APP_LIMITS } from '../limits.ts';

describe('APP_LIMITS', () => {
	it('has an area for the app as a whole and for each type of file that has limits, in the order of the app', () => {
		expect(Object.keys(APP_LIMITS)).toEqual(['manifest', 'wholeApp', 'displayStrings', 'appStrings', 'description', 'pictures', 'appIcon', 'agentIcons', 'script']);
	});

	it('holds only whole numbers above 0', () => {
		const limits = Object.values(APP_LIMITS).flatMap((area) => Object.values(area));
		expect(limits.length).toBeGreaterThan(10);
		expect(limits.filter((limit) => !(Number.isInteger(limit) && limit > 0))).toEqual([]);
	});

	it('holds the limits proposed for an app, 256 files among them', () => {
		expect(APP_LIMITS).toEqual({
			manifest: { maxLocales: 64 },
			wholeApp: { maxFiles: 256, maxBytes: 10 * 1024 * 1024 },
			displayStrings: { maxNameLength: 64 },
			appStrings: { maxBytes: 64 * 1024, maxDepth: 64 },
			description: { maxBytes: 64 * 1024 },
			pictures: { maxCount: 12, maxBytes: 512 * 1024, maxSide: 2000 },
			appIcon: { maxBytes: 64 * 1024, maxSide: 256 },
			agentIcons: { maxBytes: 16 * 1024, maxSide: 128 },
			script: { maxBytes: 4 * 1024 * 1024 },
		});
	});
});
