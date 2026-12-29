import { describe, expect, it } from 'vitest';
import { changedApp, type Changes, MANIFEST, pngOf, refusalOrNone } from '../../../test/making.ts';
import { AGENT_ICON_FILE, agentIconFileOf, checkAgentIcons } from '../agent_icon.ts';
import { APP_LIMITS } from '../../../app/limits.ts';

const ICON = 'metadata/agent-icons/0.png';
const iconsRefusalOf = (changes: Changes) => refusalOrNone(checkAgentIcons({ files: changedApp(changes), agentCount: MANIFEST.agentCount }));

describe('AGENT_ICON_FILE', () => {
	it("is where an agent's icon is, by the agent's number", () => {
		expect(AGENT_ICON_FILE.exec('metadata/agent-icons/12.png')?.[1]).toBe('12');
		expect(['metadata/agent-icons/taker.png', 'metadata/agent-icons/01.png'].some((file) => AGENT_ICON_FILE.test(file))).toBe(false);
	});
});

describe('checkAgentIcons', () => {
	it('takes an icon for every agent', () => {
		expect(iconsRefusalOf({})).toBeUndefined();
	});

	it('refuses an app with an agent that has no icon, naming the first missing', () => {
		expect(iconsRefusalOf({ 'metadata/agent-icons/1.png': undefined })).toEqual({ file: 'metadata/agent-icons/1.png', mistakes: [{ path: '', message: 'is missing: every agent has its icon, a PNG named by its number' }] });
		expect(iconsRefusalOf({ [ICON]: undefined, 'metadata/agent-icons/1.png': undefined })?.file).toBe(ICON);
	});

	it(`takes a square PNG of at most ${APP_LIMITS.agentIcons.maxSide} pixels a side and ${APP_LIMITS.agentIcons.maxBytes} bytes`, () => {
		expect(iconsRefusalOf({ [ICON]: pngOf({ width: APP_LIMITS.agentIcons.maxSide, height: APP_LIMITS.agentIcons.maxSide, padding: APP_LIMITS.agentIcons.maxBytes - 33 }) })).toBeUndefined();
	});

	it('refuses an icon of no agent of the app', () => {
		expect(iconsRefusalOf({ 'metadata/agent-icons/2.png': pngOf({ width: 32, height: 32 }) })).toEqual({
			file: 'metadata/agent-icons/2.png',
			mistakes: [{ path: '', message: "is the icon of no agent of the app: the manifest counts 2 agents, and an icon is named by an agent's number" }],
		});
	});

	it.each([
		['one that is not square', pngOf({ width: 64, height: 48 }), "is 64 by 48 pixels, and an agent's icon is square, at most 128 a side"],
		['a larger one', pngOf({ width: 256, height: 256 }), "is 256 by 256 pixels, and an agent's icon is square, at most 128 a side"],
		['a larger file', pngOf({ width: 64, height: 64, padding: APP_LIMITS.agentIcons.maxBytes }), `takes ${APP_LIMITS.agentIcons.maxBytes + 33} bytes, and may take at most 16 KB`],
	])('refuses %s', (_label, bytes, message) => {
		expect(iconsRefusalOf({ [ICON]: bytes })).toEqual({ file: ICON, mistakes: [{ path: '', message }] });
	});
});

it('gives where the icon of an agent is', () => {
	expect(agentIconFileOf(12)).toBe('metadata/agent-icons/12.png');
	expect(AGENT_ICON_FILE.test(agentIconFileOf(12))).toBe(true);
});
