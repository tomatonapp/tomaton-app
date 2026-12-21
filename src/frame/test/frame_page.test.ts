/** The frame's page and its policy, made together: the page's one script, its own code before the app's, allowed by its hash and nothing else. */
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { type FramePageAndCsp, framePageAndCspOf } from '../frame_page.ts';

const SITE_ORIGIN = 'https://tomaton.example';

/** The page and the policy of `script` and `styles`, '' unless given, for the site of the tests, with its sound blocked when `isSoundBlocked`. */
const framePageAndCspFor = ({ script, styles = '', isSoundBlocked }: { readonly script: string; readonly styles?: string; readonly isSoundBlocked?: boolean }): Promise<FramePageAndCsp> =>
	Effect.runPromise(framePageAndCspOf({ script, styles, siteOrigin: SITE_ORIGIN, ...(isSoundBlocked === undefined ? {} : { isSoundBlocked }) }));

/** The text between the page's script tags, as a browser reads it. */
const scriptTextOf = (page: string): string => /<script type="module">([^]*)<\/script>/u.exec(page)?.[1] ?? '';

/** The SHA-256 of `text`, in UTF-8, in base64, worked out apart from the page's own code. */
const sha256Of = (text: string): string =>
	createHash('sha256')
		.update(text, 'utf8')
		.digest('base64');

/** The hashes the policy `csp` allows a script by. */
const scriptHashesOf = (csp: string): ReadonlyArray<string> => [...csp.matchAll(/'sha256-([^']+)'/gu)].map((found) => found[1] ?? '');

/** The names WebRTC has in a browser, which the page's own code takes away. */
const WEBRTC_NAMES = ['RTCPeerConnection', 'webkitRTCPeerConnection', 'mozRTCPeerConnection', 'RTCDataChannel', 'RTCSessionDescription', 'RTCIceCandidate'];

/** The names a script makes sound with, which the page's own code takes away when its sound is blocked. */
const SOUND_NAMES = ['AudioContext', 'webkitAudioContext', 'speechSynthesis', 'MediaStreamTrackGenerator', 'MediaSource', 'ManagedMediaSource', 'webkitMediaSource'];

/** Names of sound that are left: what makes no sound under the frame's policy (`OfflineAudioContext` renders and plays nothing, and an `<audio>` may load nothing). */
const NAMES_LEFT = ['OfflineAudioContext', 'Audio', 'SpeechSynthesisUtterance'];

/** A context standing in for a browser's global object: a name of WebRTC that cannot be deleted or defined again (`RTCFixed`), every name of `WEBRTC_NAMES` and `SOUND_NAMES` as a browser defines an interface, `NAMES_LEFT`, and two names that are not WebRTC's. */
const browserLikeContext = (): vm.Context => {
	const context = vm.createContext({});
	vm.runInContext(
		`Object.defineProperty(globalThis, 'RTCFixed', { value: 1, writable: false, configurable: false });
		for (const name of ${JSON.stringify([...WEBRTC_NAMES, ...SOUND_NAMES, ...NAMES_LEFT, 'WebSocket', 'NotRTC'])}) {
			Object.defineProperty(globalThis, name, { value: function () {}, writable: true, configurable: true });
		}`,
		context,
	);
	return context;
};

/** That `name` is undefined in `context` for good: it can be neither assigned nor defined again. */
const expectUndefinedForGood = ({ context, name }: { readonly context: vm.Context; readonly name: string }): void => {
	expect([name, runIn({ context, expression: `typeof ${name}` })]).toEqual([name, 'undefined']);
	expect(runIn({ context, expression: `Object.getOwnPropertyDescriptor(globalThis, '${name}')` })).toEqual({ value: undefined, writable: false, enumerable: false, configurable: false });
	expect(() => runIn({ context, expression: `'use strict'; ${name} = function () {};` })).toThrow('Cannot assign to read only property');
	expect(() => runIn({ context, expression: `Object.defineProperty(globalThis, '${name}', { value: function () {} });` })).toThrow('Cannot redefine property');
};

/** What `expression`, run in `context`, gives. */
const runIn = ({ context, expression }: { readonly context: vm.Context; readonly expression: string }): unknown => vm.runInContext(expression, context);

describe('framePageAndCspOf', () => {
	it('puts the styles and one script in one document, the script a module, and holds no data', async () => {
		const { page } = await framePageAndCspFor({ script: 'document.body.append("hi");', styles: 'body { margin: 0; }' });
		expect(page.startsWith('<!doctype html>\n')).toBe(true);
		expect(page).toContain('<style>body { margin: 0; }</style>');
		expect(page.match(/<script/g)).toEqual(['<script']);
		expect(scriptTextOf(page).endsWith('\ndocument.body.append("hi");')).toBe(true);
		expect(page).not.toContain('application/json');
	});

	it("begins the page's script with its own code, the same for every app, and the app's script after it", async () => {
		const ownCode = scriptTextOf((await framePageAndCspFor({ script: '' })).page);
		expect(ownCode).toContain('RTC');
		expect(scriptTextOf((await framePageAndCspFor({ script: 'let shown = true;' })).page)).toBe(`${ownCode}let shown = true;`);
	});

	it("allows the page's script alone, by the SHA-256 of the text between its tags, and no inline script beside it", async () => {
		const { page, csp } = await framePageAndCspFor({ script: 'document.body.append("hi");' });
		expect(scriptHashesOf(csp)).toEqual([sha256Of(scriptTextOf(page))]);
		expect(csp).toContain(`script-src 'sha256-${sha256Of(scriptTextOf(page))}';`);
		expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/u);
	});

	it('keeps scripts in a sandbox, styles inline and nothing over the network, refuses WebRTC, and names who may hold the frame', async () => {
		const { page, csp } = await framePageAndCspFor({ script: '' });
		expect(csp.split('; ')).toEqual([
			'sandbox allow-scripts',
			"default-src 'none'",
			`script-src 'sha256-${sha256Of(scriptTextOf(page))}'`,
			"style-src 'unsafe-inline'",
			'img-src data:',
			"connect-src 'none'",
			"form-action 'none'",
			"webrtc 'block'",
			`frame-ancestors ${SITE_ORIGIN}`,
		]);
		expect(csp).not.toContain('allow-same-origin');
	});

	it('gives two scripts two hashes', async () => {
		const [first, second] = await Promise.all(['let shown = 1;', 'let shown = 2;'].map(async (script) => scriptHashesOf((await framePageAndCspFor({ script })).csp)));
		expect(first).toHaveLength(1);
		expect(second).toHaveLength(1);
		expect(first).not.toEqual(second);
	});

	it('breaks up a closing tag inside the code, so that it cannot end its element, and hashes the script as it is written into the page', async () => {
		const { page, csp } = await framePageAndCspFor({ script: 'const end = "</script><p>";', styles: 'a::after { content: "</style>"; }' });
		expect(page).toContain('const end = "<\\/script><p>";</script>');
		expect(page).toContain('content: "<\\/style>";');
		expect(page.match(/<\/script>/g)).toHaveLength(1);
		expect(page.match(/<\/style>/g)).toHaveLength(1);
		expect(scriptHashesOf(csp)).toEqual([sha256Of(scriptTextOf(page))]);
	});

	it("writes each line break as \\n and NUL as U+FFFD, as a browser's parser hands them to the script it hashes", async () => {
		const { page, csp } = await framePageAndCspFor({ script: 'let a = 1;\r\nlet b = 2;\rlet c = `\0`;' });
		expect(scriptTextOf(page).endsWith('\nlet a = 1;\nlet b = 2;\nlet c = `\uFFFD`;')).toBe(true);
		expect(page).not.toMatch(/[\r\0]/u);
		expect(scriptHashesOf(csp)).toEqual([sha256Of(scriptTextOf(page))]);
	});

	it("has its own code, run as the module it is in, leave every name of WebRTC undefined for good, past one it cannot take away, and nothing else", async () => {
		const context = browserLikeContext();
		runIn({ context, expression: `'use strict';\n${scriptTextOf((await framePageAndCspFor({ script: '' })).page)}` });
		for (const name of WEBRTC_NAMES) {
			expectUndefinedForGood({ context, name });
		}
		expect(runIn({ context, expression: '[typeof WebSocket, typeof NotRTC, RTCFixed]' })).toEqual(['function', 'function', 1]);
		for (const name of [...SOUND_NAMES, ...NAMES_LEFT]) {
			expect([name, runIn({ context, expression: `typeof ${name}` })]).toEqual([name, 'function']);
		}
	});
});

describe('framePageAndCspOf, with the sound blocked', () => {
	it('takes nothing of sound away unless asked to, and is then the same page as when not blocked', async () => {
		const page = (await framePageAndCspFor({ script: 'let shown = true;' })).page;
		expect(scriptTextOf(page)).not.toContain('AudioContext');
		expect((await framePageAndCspFor({ script: 'let shown = true;', isSoundBlocked: false })).page).toBe(page);
	});

	it("puts the code that takes sound away after the code that takes WebRTC away, and the app's script after both", async () => {
		const ownCode = scriptTextOf((await framePageAndCspFor({ script: '' })).page);
		const blockedScript = scriptTextOf((await framePageAndCspFor({ script: 'let shown = true;', isSoundBlocked: true })).page);
		expect(blockedScript.startsWith(ownCode)).toBe(true);
		expect(blockedScript.endsWith('\nlet shown = true;')).toBe(true);
		for (const name of SOUND_NAMES) {
			expect(blockedScript.slice(ownCode.length)).toContain(`'${name}'`);
		}
	});

	it("allows the blocked page's script alone, by its own hash, which is not the hash of the page with sound", async () => {
		const blocked = await framePageAndCspFor({ script: 'let shown = true;', isSoundBlocked: true });
		const withSound = await framePageAndCspFor({ script: 'let shown = true;' });
		expect(scriptHashesOf(blocked.csp)).toEqual([sha256Of(scriptTextOf(blocked.page))]);
		expect(scriptHashesOf(blocked.csp)).not.toEqual(scriptHashesOf(withSound.csp));
		expect(blocked.csp.replace(/'sha256-[^']+'/u, '')).toBe(withSound.csp.replace(/'sha256-[^']+'/u, ''));
	});

	it('has its own code leave every name of sound undefined for good, as WebRTC, and nothing else', async () => {
		const context = browserLikeContext();
		runIn({ context, expression: `'use strict';\n${scriptTextOf((await framePageAndCspFor({ script: '', isSoundBlocked: true })).page)}` });
		for (const name of [...WEBRTC_NAMES, ...SOUND_NAMES]) {
			expectUndefinedForGood({ context, name });
		}
		for (const name of NAMES_LEFT) {
			expect([name, runIn({ context, expression: `typeof ${name}` })]).toEqual([name, 'function']);
		}
		expect(runIn({ context, expression: '[typeof WebSocket, typeof NotRTC, RTCFixed]' })).toEqual(['function', 'function', 1]);
	});

	it('defines a name of sound the browser lacks as undefined for good, so that no script defines it after', async () => {
		const context = vm.createContext({});
		runIn({ context, expression: `'use strict';\n${scriptTextOf((await framePageAndCspFor({ script: '', isSoundBlocked: true })).page)}` });
		for (const name of SOUND_NAMES) {
			expectUndefinedForGood({ context, name });
		}
	});
});
