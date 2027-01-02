import { describe, expect, it } from 'vitest';
import { bytesOf } from '../../schema/sync/test/making.ts';
import { changedApp, type Changes, MANIFEST, NO_CONFIG_FIELDS, pngOf, refusalOrNone } from '../../test/making.ts';
import { checkMetadata } from '../metadata.ts';

const refusalWith = (changes: Changes) => refusalOrNone(checkMetadata({ files: changedApp(changes), manifest: MANIFEST, configFields: NO_CONFIG_FIELDS }));

describe('checkMetadata', () => {
	it('takes metadata whose every file is right, and passes over what is outside it', () => {
		expect(refusalWith({ 'README.md': bytesOf(''), 'manifest.json': bytesOf('{') })).toBeUndefined();
	});

	it.each([
		'metadata/description.md',
		'metadata/en-GB/description.md',
		'metadata/en/notes.md',
		'metadata/images/Stage.png',
		'metadata/images/stage.svg',
		'metadata/agent-icons/taker.png',
		'metadata/agent-icons/01.png',
		'metadata/app-iconxpng',
	])('refuses %s, which has no place, saying what may be there', (file) => {
		expect(refusalWith({ [file]: bytesOf('') })).toEqual({
			file,
			mistakes: [{
				path: '',
				message:
					'has no place in an app: metadata/ holds app-icon.png, images/<name>.png (a name of a-z, 0-9 and -), agent-icons/<n>.png, and the locale directories the manifest names (lowercase letters, digits and -), each holding display-strings.json, app-strings.json and description.md',
			}],
		});
	});

	it("refuses an app without the app's icon", () => {
		expect(refusalWith({ 'metadata/app-icon.png': undefined })).toEqual({ file: 'metadata/app-icon.png', mistakes: [{ path: '', message: 'is missing: every app has it' }] });
	});

	const wrongIcon = pngOf({ width: 3, height: 4 });
	// Each mistake is in a file checked later than the one before it, so the order of the checks is what is tested.
	it.each<readonly [string, Changes, string]>([
		['a file with no place, before the strings', { 'metadata/notes.md': bytesOf(''), 'metadata/en/display-strings.json': bytesOf('{}') }, 'metadata/notes.md'],
		['the strings, before a picture', { 'metadata/en/display-strings.json': bytesOf('{}'), 'metadata/images/pile.png': bytesOf('') }, 'metadata/en/display-strings.json'],
		['a picture that no description shows', { 'metadata/images/more.png': pngOf({ width: 1, height: 1 }) }, 'metadata/images/more.png'],
		["a picture, before the app's icon", { 'metadata/images/pile.png': bytesOf(''), 'metadata/app-icon.png': wrongIcon }, 'metadata/images/pile.png'],
		["the app's icon, before an agent's", { 'metadata/app-icon.png': wrongIcon, 'metadata/agent-icons/0.png': wrongIcon }, 'metadata/app-icon.png'],
		["an agent's icon, last", { 'metadata/agent-icons/0.png': wrongIcon }, 'metadata/agent-icons/0.png'],
	])('refuses %s', (_, changes, file) => {
		expect(refusalWith(changes)?.file).toBe(file);
	});
});
