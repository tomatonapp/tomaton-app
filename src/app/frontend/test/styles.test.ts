/** The validator of `frontend/styles.css`, which checks nothing of it but its place. */
import { describe, expect, it } from 'vitest';
import { checkLayout } from '../../../layout.ts';
import { bytesOf, changedApp, refusalOf } from '../../../test/test_app.ts';
import { STYLES_FILE } from '../styles.ts';

describe('STYLES_FILE', () => {
	it('is where the styles are: a place in an app, which may be empty or left out', () => {
		expect(STYLES_FILE).toBe('frontend/styles.css');
		expect(refusalOf(checkLayout(changedApp({ [STYLES_FILE]: undefined })))).toBeUndefined();
		expect(refusalOf(checkLayout(changedApp({ [STYLES_FILE]: bytesOf('') })))).toBeUndefined();
	});
});
