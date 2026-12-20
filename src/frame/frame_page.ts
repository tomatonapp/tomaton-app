/**
 * The frame's page: what the sandbox serves at an app's address, the
 * app's `frontend/script.js` and `frontend/styles.css` wrapped in one
 * HTML document, and the policy it is served with. It is here because the
 * sandbox in production and the devkit's both serve it, and it is the
 * app that knows what `frontend/` holds.
 *
 * The page adds no code of its own, so what the frame does is the author's
 * script's. It holds no data, and its address carries none, but for the
 * file pass that opens it at the site's sandbox (`file_pass.ts`): what the
 * frame is told comes by message, so one page serves every room of an app.
 */

/**
 * The Content-Security-Policy the frame's page is served with. An app's
 * frontend is written by AI and nobody reviews it line by line, so:
 * - sandbox allow-scripts: scripts run, but the page has no origin of its
 *   own: no cookies, no storage, no popups, no navigating the page that
 *   holds it.
 * - default-src 'none', connect-src 'none': no network requests at all.
 * - script-src / style-src 'unsafe-inline': only code inside the document
 *   itself, which is why the script and the styles are written into it.
 * - img-src data: a picture must be inside the script or the styles, or an
 *   actor's icon the site hands over as a data: URL.
 *
 * `frameCspOf` adds who may hold the frame.
 */
export const FRAME_CSP =
	"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'";

/** The policy of the frame's page when only `siteOrigin` may hold it in a frame (`frame-ancestors`). Opened in a tab of its own, the page is harmless, and held by any other page it is not shown. */
export const frameCspOf = (siteOrigin: string): string => `${FRAME_CSP}; frame-ancestors ${siteOrigin}`;

/** A closing tag inside the code would end its element early, so it is broken up: `</script` as `<\/script`, `</style` as `<\/style`. */
const withClosingTagBroken = ({ code, tag }: { readonly code: string; readonly tag: 'script' | 'style' }): string => code.replaceAll(`</${tag}`, `<\\/${tag}`);

/** The frame's page: the app's styles and script, as they were built, in one document, and nothing else. The script is a module, run once the document is read, so it finds `document.body` there. */
export const framePageOf = ({ script, styles }: { readonly script: string; readonly styles: string }): string =>
	[
		'<!doctype html>',
		'<html>',
		'<head>',
		'<meta charset="utf-8">',
		'<meta name="viewport" content="width=device-width, initial-scale=1">',
		`<style>${withClosingTagBroken({ code: styles, tag: 'style' })}</style>`,
		'</head>',
		'<body>',
		`<script type="module">${withClosingTagBroken({ code: script, tag: 'script' })}</script>`,
		'</body>',
		'</html>',
		'',
	].join('\n');
