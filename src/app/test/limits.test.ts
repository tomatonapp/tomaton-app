import { expect, it } from 'vitest';
import { APP_LIMITS } from '../limits.ts';

it('holds the limits of an app', () => {
	expect(APP_LIMITS).toEqual({
		wholeApp: { maxFiles: 256, maxBytes: 10 * 1024 * 1024 },
		json: { maxBytes: 1024 * 1024 },
		definition: { maxDepth: 64 },
		config: { maxFields: 10, maxFieldNameLength: 100, maxValues: 20, maxValueLength: 100 },
		manifest: { maxActors: 100, maxAsyncActors: 10, minSessionSeconds: 10, maxSessionSeconds: 120, maxAgents: 10, maxLocales: 64 },
		displayStrings: { maxNameLength: 64 },
		appStrings: { maxBytes: 64 * 1024, maxDepth: 64 },
		description: { maxBytes: 64 * 1024 },
		pictures: { maxCount: 12, maxBytes: 512 * 1024, maxSide: 2000 },
		appIcon: { maxBytes: 64 * 1024, maxSide: 256 },
		agentIcons: { maxBytes: 16 * 1024, maxSide: 128 },
		script: { maxBytes: 4 * 1024 * 1024 },
	});
});
