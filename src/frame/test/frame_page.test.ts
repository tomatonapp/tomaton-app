/** The frame's page and its policy. */
import { describe, expect, it } from 'vitest';
import { FRAME_CSP, frameCspOf, framePageOf } from '../frame_page.ts';

describe('FRAME_CSP', () => {
	it('allows scripts in a sandbox, and nothing over the network', () => {
		expect(FRAME_CSP).toContain('sandbox allow-scripts;');
		expect(FRAME_CSP).toContain("default-src 'none'");
		expect(FRAME_CSP).toContain("connect-src 'none'");
		expect(FRAME_CSP).toContain('img-src data:');
		expect(FRAME_CSP).not.toContain('allow-same-origin');
	});
});

describe('frameCspOf', () => {
	it('names who may hold the frame', () => {
		expect(frameCspOf('https://tomaton.example')).toBe(`${FRAME_CSP}; frame-ancestors https://tomaton.example`);
	});
});

describe('framePageOf', () => {
	it('puts the styles and the script in one document, the script as a module', () => {
		const page = framePageOf({ script: 'document.body.append("hi");', styles: 'body { margin: 0; }' });
		expect(page.startsWith('<!doctype html>\n')).toBe(true);
		expect(page).toContain('<style>body { margin: 0; }</style>');
		expect(page).toContain('<script type="module">document.body.append("hi");</script>');
	});

	it('adds no code of its own and holds no data', () => {
		const page = framePageOf({ script: '', styles: '' });
		expect(page.match(/<script/g)).toHaveLength(1);
		expect(page).not.toContain('application/json');
	});

	it('breaks up a closing tag inside the code, so that it cannot end its element', () => {
		const page = framePageOf({ script: 'const end = "</script><p>";', styles: 'a::after { content: "</style>"; }' });
		expect(page).toContain('const end = "<\\/script><p>";');
		expect(page).toContain('content: "<\\/style>";');
		expect(page.match(/<\/script>/g)).toHaveLength(1);
		expect(page.match(/<\/style>/g)).toHaveLength(1);
	});
});
