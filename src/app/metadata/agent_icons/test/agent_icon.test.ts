/** The validator of `metadata/agent-icons/<n>.png`: one for every agent, each a square PNG small enough. */
import { describe, expect, it } from 'vitest';
import { changedApp, MANIFEST, pngOf, refusalOf } from '../../../../test/test_app.ts';
import { checkAgentIcons, AGENT_ICON_FILE, agentIconFileOf } from '../agent_icon.ts';
import { APP_LIMITS } from '../../../../limits.ts';

const ICON = 'metadata/agent-icons/0.png';
const iconsRefusalOf = (changes: Parameters<typeof changedApp>[0]) => refusalOf(checkAgentIcons({ files: changedApp(changes), manifest: MANIFEST }));

describe('AGENT_ICON_FILE and agentIconFileOf', () => {
	it("are where an agent's icon is, by the agent's number", () => {
		expect(agentIconFileOf(12)).toBe('metadata/agent-icons/12.png');
		expect(AGENT_ICON_FILE.exec('metadata/agent-icons/12.png')?.[1]).toBe('12');
		expect(['metadata/agent-icons/taker.png', 'metadata/agent-icons/01.png'].some((file) => AGENT_ICON_FILE.test(file))).toBe(false);
	});
});

describe('checkAgentIcons', () => {
	it('takes an icon for every agent', () => {
		expect(iconsRefusalOf({})).toBeUndefined();
	});

	it('refuses an app with an agent that has no icon, naming the first missing', () => {
		expect(iconsRefusalOf({ 'metadata/agent-icons/1.png': undefined })).toEqual({ file: 'metadata/agent-icons/1.png', reasons: [{ path: '', message: 'is missing: every agent has its icon, a PNG named by its number' }] });
		expect(iconsRefusalOf({ [ICON]: undefined, 'metadata/agent-icons/1.png': undefined })?.file).toBe(ICON);
	});

	it('takes an app with no agents, and no icons', () => {
		const files = changedApp({ [ICON]: undefined, 'metadata/agent-icons/1.png': undefined });
		expect(refusalOf(checkAgentIcons({ files, manifest: { ...MANIFEST, agentCount: 0 } }))).toBeUndefined();
	});

	it(`takes a square PNG of at most ${APP_LIMITS.agentIcons.maxSide} pixels a side and ${APP_LIMITS.agentIcons.maxBytes} bytes`, () => {
		expect(iconsRefusalOf({ [ICON]: pngOf({ width: APP_LIMITS.agentIcons.maxSide, height: APP_LIMITS.agentIcons.maxSide, padding: APP_LIMITS.agentIcons.maxBytes - 33 }) })).toBeUndefined();
	});

	it('refuses an icon of no agent of the app', () => {
		expect(iconsRefusalOf({ 'metadata/agent-icons/2.png': pngOf({ width: 32, height: 32 }) })).toEqual({
			file: 'metadata/agent-icons/2.png',
			reasons: [{ path: '', message: "is the icon of no agent of the app: the manifest counts 2 agents, and an icon is named by an agent's number" }],
		});
	});

	it.each([
		['one that is not square', pngOf({ width: 64, height: 48 }), "is 64 by 48 pixels, and an agent's icon is square, at most 128 a side"],
		['a larger one', pngOf({ width: 256, height: 256 }), "is 256 by 256 pixels, and an agent's icon is square, at most 128 a side"],
		['a larger file', pngOf({ width: 64, height: 64, padding: APP_LIMITS.agentIcons.maxBytes }), `takes ${APP_LIMITS.agentIcons.maxBytes + 33} bytes, and may take at most 16 KB`],
	])('refuses %s', (_label, bytes, message) => {
		expect(iconsRefusalOf({ [ICON]: bytes })).toEqual({ file: ICON, reasons: [{ path: '', message }] });
	});
});
