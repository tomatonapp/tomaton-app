/**
 * The frame's page: what the sandbox serves at an app's address, the
 * app's `frontend/script.js` and `frontend/styles.css` wrapped in one
 * HTML document, and the policy it is served with. It is here because the
 * sandbox in production and the devkit's both serve it, and it is the
 * app that knows what `frontend/` holds.
 *
 * The page's one script is its own code, which takes WebRTC away, and sound
 * too when the page is asked for with its sound blocked, followed by the
 * app's script, and the policy allows that script alone, by its hash: no
 * other script runs in the frame, nor in a frame the app's code makes, so the
 * app's code runs only where they were taken away first. The page holds no
 * data, and its address carries none, but for the file pass that opens it at
 * the site's sandbox (`file_pass.ts`): what the frame is told comes by
 * message, so one page serves every room of an app.
 */
import { Effect } from 'effect';
import * as Base64 from 'effect/encoding/Base64';

/**
 * The page's own code, run before the app's: it deletes every global of
 * WebRTC (`RTCPeerConnection` and the rest, with their prefixed names) and
 * defines each again as `undefined`, for good, each in a `try` of its own so
 * that one refusal stops nothing. WebRTC sends to any address, and no
 * directive of the policy that a browser honours refuses it.
 */
const WEBRTC_REMOVAL = [
	'for (const name of Object.getOwnPropertyNames(globalThis)) {',
	'\tif (/^(?:RTC|webkitRTC|mozRTC)/.test(name)) {',
	'\t\ttry {',
	'\t\t\tdelete globalThis[name];',
	'\t\t} catch {}',
	'\t\ttry {',
	'\t\t\tObject.defineProperty(globalThis, name, { value: undefined, writable: false, configurable: false });',
	'\t\t} catch {}',
	'\t}',
	'}',
].join('\n');

/**
 * The page's own code that takes sound away, run before the app's when the
 * page is asked for with its sound blocked: it deletes every global a script
 * makes sound with, under the frame's policy, and defines each again as
 * `undefined`, for good, each in a `try` of its own. They are Web Audio, the
 * browser's speech, and a media element fed by the script itself (an audio
 * track it writes, in Chrome, and a `MediaSource`, in Firefox), since the
 * policy refuses a media element any address.
 */
const SOUND_REMOVAL = [
	"for (const name of ['AudioContext', 'webkitAudioContext', 'speechSynthesis', 'MediaStreamTrackGenerator', 'MediaSource', 'ManagedMediaSource', 'webkitMediaSource']) {",
	'\ttry {',
	'\t\tdelete globalThis[name];',
	'\t} catch {}',
	'\ttry {',
	'\t\tObject.defineProperty(globalThis, name, { value: undefined, writable: false, configurable: false });',
	'\t} catch {}',
	'}',
].join('\n');

/** A frame's page and the policy it is served with, which names the page's script. */
export type FramePageAndCsp = { readonly page: string; readonly csp: string };

/** A closing tag inside the code would end its element early, so it is broken up: `</script` as `<\/script`, `</style` as `<\/style`. */
const withClosingTagBroken = ({ code, tag }: { readonly code: string; readonly tag: 'script' | 'style' }): string => code.replaceAll(`</${tag}`, `<\\/${tag}`);

/** `code` as a browser's HTML parser hands it to its script: each line break as `\n`, and NUL as U+FFFD. The hash is of the text the browser hashes, and the script runs as it did, since the browser runs the text so changed. */
const asParsedByHtml = (code: string): string =>
	code
		.replaceAll(/\r\n?/gu, '\n')
		.replaceAll('\0', '\uFFFD');

/** The page's own code: what takes WebRTC away, and what takes sound away when `isSoundBlocked`. */
const ownCodeOf = (isSoundBlocked: boolean): string => (isSoundBlocked ? `${WEBRTC_REMOVAL}\n${SOUND_REMOVAL}` : WEBRTC_REMOVAL);

/** The page's one script: its own code, with sound taken away when `isSoundBlocked`, then the app's `script`, as it is written into the page. */
const pageScriptOf = ({ script, isSoundBlocked }: { readonly script: string; readonly isSoundBlocked: boolean }): string =>
	asParsedByHtml(`${ownCodeOf(isSoundBlocked)}\n${withClosingTagBroken({ code: script, tag: 'script' })}`);

/** The SHA-256 of `text`, in UTF-8, in base64: how a policy names an inline script it allows. */
const sha256Of = (text: string): Effect.Effect<string> =>
	Effect.promise(() => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).pipe(
		Effect.map((digest) => Base64.encode(new Uint8Array(digest))),
	);

/**
 * The policy of a frame's page whose script's SHA-256 is `scriptHash`, which
 * only `siteOrigin` may hold in a frame. An app's frontend is written by AI
 * and nobody reviews it line by line, so:
 * - sandbox allow-scripts: scripts run, but the page has no origin of its
 *   own: no cookies, no storage, no popups, no navigating the page that
 *   holds it.
 * - default-src 'none', connect-src 'none': no network requests at all.
 * - script-src the hash: the page's one script and no other, in the page or
 *   in a frame made in it, so no script made at run time, `javascript:`
 *   address or handler written in an attribute runs, and no code runs before
 *   the page's own.
 * - style-src 'unsafe-inline': only styles inside the document itself.
 * - img-src data: a picture must be inside the script or the styles, or an
 *   actor's icon the site hands over as a data: URL.
 * - webrtc 'block': for a browser that honours it, which none does yet.
 * - frame-ancestors: held by any other page, the page is not shown; opened
 *   in a tab of its own, it is harmless.
 */
const cspOf = ({ scriptHash, siteOrigin }: { readonly scriptHash: string; readonly siteOrigin: string }): string =>
	[
		'sandbox allow-scripts',
		"default-src 'none'",
		`script-src 'sha256-${scriptHash}'`,
		"style-src 'unsafe-inline'",
		'img-src data:',
		"connect-src 'none'",
		"form-action 'none'",
		"webrtc 'block'",
		`frame-ancestors ${siteOrigin}`,
	].join('; ');

/** The page of `pageScript` and the app's `styles`, in one document and nothing else. The script is a module, run once the document is read, so it finds `document.body` there. */
const pageOf = ({ pageScript, styles }: { readonly pageScript: string; readonly styles: string }): string =>
	[
		'<!doctype html>',
		'<html>',
		'<head>',
		'<meta charset="utf-8">',
		'<meta name="viewport" content="width=device-width, initial-scale=1">',
		`<style>${withClosingTagBroken({ code: styles, tag: 'style' })}</style>`,
		'</head>',
		'<body>',
		`<script type="module">${pageScript}</script>`,
		'</body>',
		'</html>',
		'',
	].join('\n');

/**
 * The frame's page of an app's `script` and `styles`, as they were built, and
 * its policy, which only `siteOrigin` may hold in a frame; made together,
 * since the policy names the page's script by its hash. With
 * `isSoundBlocked`, the page takes sound away before the app's script runs,
 * whatever that script does; an app that heeds `isSoundOn` notices nothing,
 * as long as it is told that sound is off.
 */
export const framePageAndCspOf = Effect.fnUntraced(function* ({
	script,
	styles,
	siteOrigin,
	isSoundBlocked = false,
}: {
	readonly script: string;
	readonly styles: string;
	readonly siteOrigin: string;
	readonly isSoundBlocked?: boolean;
}): Effect.fn.Return<FramePageAndCsp> {
	const pageScript = pageScriptOf({ script, isSoundBlocked });
	const scriptHash = yield* sha256Of(pageScript);
	return { page: pageOf({ pageScript, styles }), csp: cspOf({ scriptHash, siteOrigin }) };
});
