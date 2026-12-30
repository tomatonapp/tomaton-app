import { readFileSync } from 'node:fs';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { readAsyncMain } from '../../schema/async/async_tomatons.ts';
import { exampleFiles } from '../../schema/async/test/making.ts';
import { asyncFrontendTypesOf } from '../async_frontend_types.ts';
import { diagnosticsOf } from './compiling.ts';

/** The file of the example, with app strings of its own. */
const LANTERN_TYPES = asyncFrontendTypesOf({
	main: Effect.runSync(readAsyncMain(exampleFiles().main)),
	appStrings: { left: '{seconds} seconds left' },
	appStringsFile: 'metadata/en/app-strings.json',
});

/** What TypeScript says of a frontend `code` written against the example's file. */
const diagnosticsOfFrontend = (code: string): ReadonlyArray<string> =>
	diagnosticsOf({ 'messages.ts': LANTERN_TYPES, 'frontend.ts': `import type { MessageToFrame, MessageToSite, ShowMessage, TomatonAction, View } from './messages.ts';\n${code}` });

it('writes the file `lantern_messages.ts`, to the character', () => {
	expect(LANTERN_TYPES).toBe(readFileSync(new URL('lantern_messages.ts', import.meta.url), 'utf8'));
});

it('writes nothing of an info, of a view before the view, or of scenes', () => {
	expect(LANTERN_TYPES).not.toMatch(/\bInfo\b|previousView|isActive|submittedAction|awaitedActors|'shown'/u);
});

describe('the file, compiled', () => {
	it('is TypeScript, and takes a frontend that draws a view and sends an action whenever it likes', () => {
		expect(diagnosticsOfFrontend(`
const tellSite = (message: MessageToSite): void => undefined;
const onMessage = (message: MessageToFrame): string => {
	if (message.type === 'config') {
		return message.strings.left;
	}
	const view: View = message.view;
	return String(view.places[message.actorIndex]) + String(message.sessionMilliseconds - message.elapsedMilliseconds) + String(message.isSoundOn) + String(message.showNumber) + String(message.result?.[0]);
};
tellSite({ type: 'ready', version: 1 });
const action: TomatonAction = { step: 1 };
tellSite({ type: 'action', action });
export { onMessage };
`)).toEqual([]);
	});

	it.each([
		['shown, which an async frame does not say', "const sent: MessageToSite = { type: 'shown', showNumber: 1 };"],
		['an action without its field', "const sent: MessageToSite = { type: 'action', action: {} };"],
		['an info, which there is none of', 'const read = (message: ShowMessage): unknown => message.info;'],
		['the view before, which is not sent', 'const read = (message: ShowMessage): unknown => message.previousView;'],
	])('refuses %s', (_, code) => {
		expect(diagnosticsOfFrontend(`${code}\nexport {};`)).toHaveLength(1);
	});
});
