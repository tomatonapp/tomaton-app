/**
 * The generator: the file an app's frontend is written against, made for
 * Pick Up, and compiled with TypeScript together with a frontend that
 * uses it, to see that it is TypeScript and that it refuses what it should.
 */
import { Effect } from 'effect';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { changedApp, refusalOf, validApp } from '../../test/test_app.ts';
import { MESSAGES_VERSION, readFrontendTypes } from '../frontend_types.ts';

/** Pick Up's file, generated from the small app the tests share. */
const PICK_UP_TYPES = Effect.runSync(readFrontendTypes(validApp()));

/** What TypeScript says of `files`, compiled together strictly; each by its name, as `/frontend/<name>`. */
const diagnosticsOf = (files: Readonly<Record<string, string>>): ReadonlyArray<string> => {
	const sources = new Map(Object.entries(files).map(([name, text]) => [`/frontend/${name}`, text]));
	const options: ts.CompilerOptions = {
		strict: true,
		noEmit: true,
		target: ts.ScriptTarget.ES2022,
		module: ts.ModuleKind.ESNext,
		moduleResolution: ts.ModuleResolutionKind.Bundler,
		allowImportingTsExtensions: true,
		lib: ['lib.es2022.d.ts'],
		types: [],
	};
	const host = ts.createCompilerHost(options);
	const getSourceFile = host.getSourceFile.bind(host);
	host.getSourceFile = (name, version) => {
		const text = sources.get(name);
		return text === undefined ? getSourceFile(name, version) : ts.createSourceFile(name, text, version);
	};
	host.fileExists = (name) => sources.has(name) || ts.sys.fileExists(name);
	host.directoryExists = (name) => name === '/frontend' || ts.sys.directoryExists(name);
	host.realpath = (name) => name;
	host.readFile = (name) => sources.get(name) ?? ts.sys.readFile(name);
	const program = ts.createProgram([...sources.keys()], options, host);
	return ts.getPreEmitDiagnostics(program).map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
};

/** What TypeScript says of a frontend `code` written against Pick Up's file. */
const diagnosticsOfFrontend = (code: string): ReadonlyArray<string> =>
	diagnosticsOf({ 'messages.ts': PICK_UP_TYPES, 'frontend.ts': `import type { ConfigMessage, TomatonAction, Info, MessageToFrame, MessageToSite, ShowMessage, Strings, View } from './messages.ts';\n${code}` });

describe('readFrontendTypes', () => {
	it("writes the tomaton's view, its info, its action and its app strings", () => {
		expect(PICK_UP_TYPES).toContain("export type View = {\n\treadonly phase: string;\n\treadonly currentActorIndex: number;\n\treadonly deckSize: number;\n\treadonly myHand: ReadonlyArray<{\n\t\treadonly rank: number;\n\t\treadonly suit: 'hearts' | 'spades';\n\t}>;");
		expect(PICK_UP_TYPES).toContain('export type Info = {\n\treadonly isCurrentActor: boolean;\n\treadonly deckSize: number;\n\treadonly myScore: number;\n};');
		expect(PICK_UP_TYPES).toContain('export type TomatonAction = {\n\treadonly count: number;\n};');
		expect(PICK_UP_TYPES).toContain('export type Strings = {\n\treadonly caption: {\n\t\treadonly take: string;\n\t\treadonly pass: string;\n\t};\n\treadonly suits: readonly [string, string];\n};');
	});

	it('says where it was generated from, and that it is not to be edited', () => {
		expect(PICK_UP_TYPES.split('\n')[0]).toBe('// Generated from schema/tomaton.json and metadata/en/app-strings.json by tomaton-app-types. Do not edit.');
	});

	it('writes type declarations and nothing that runs', () => {
		const statements = PICK_UP_TYPES.split('\n').filter((line) => line.startsWith('export '));
		expect(statements.length).toBeGreaterThan(0);
		expect(statements.every((line) => line.startsWith('export type '))).toBe(true);
		expect(PICK_UP_TYPES).not.toMatch(/\binterface\b|\bconst\b|\bfunction\b/u);
	});

	it(`writes the five messages, and the version ${MESSAGES_VERSION} in ready`, () => {
		for (const type of ['config', 'show', 'ready', 'shown', 'action']) {
			expect(PICK_UP_TYPES).toContain(`readonly type: '${type}'`);
		}
		expect(PICK_UP_TYPES).toContain(`export type ReadyMessage = { readonly type: 'ready'; readonly version: ${MESSAGES_VERSION} };`);
		expect(PICK_UP_TYPES).toContain("export type ShownMessage = { readonly type: 'shown'; readonly showNumber: number };");
		expect(PICK_UP_TYPES).toContain('\treadonly showNumber: number;\n\treadonly view: View;');
	});

	it('fails as the checks of the files it reads do', () => {
		expect(refusalOf(readFrontendTypes(changedApp({ 'schema/tomaton.json': undefined })))?.file).toBe('schema/tomaton.json');
		expect(refusalOf(readFrontendTypes(changedApp({ 'manifest.json': undefined })))?.file).toBe('manifest.json');
	});

	it('needs no frontend', () => {
		expect(Effect.runSync(readFrontendTypes(changedApp({ 'frontend/script.js': undefined, 'frontend/styles.css': undefined })))).toBe(PICK_UP_TYPES);
	});

	it('writes an empty record of strings for an app with none', () => {
		const files = changedApp({ 'metadata/en/app-strings.json': undefined, 'metadata/ja/app-strings.json': undefined });
		const text = Effect.runSync(readFrontendTypes(files));
		expect(text).toContain('as metadata/en/app-strings.json has them (the app has none)');
		expect(text).toContain('export type Strings = Readonly<Record<string, never>>;');
	});
});

describe('the file, compiled', () => {
	it('is TypeScript, and takes a frontend that reads and sends what the tomaton has', () => {
		const frontend = `
const tellSite = (message: MessageToSite): void => undefined;
const onMessage = (message: MessageToFrame): string => {
	if (message.type === 'config') {
		return message.strings.caption.take.replace('{actor}', message.actors[0]?.name ?? '') + message.locale;
	}
	const view: View = message.view;
	return view.phase + String(message.previousView?.deckSize) + String(message.isActive) + String(message.info?.isCurrentActor) + String(message.result?.[0]);
};
tellSite({ type: 'ready', version: 1 });
const sayShown = (message: ShowMessage): void => tellSite({ type: 'shown', showNumber: message.showNumber });
tellSite({ type: 'action', action: { count: 2 } });
const info: Info | undefined = undefined;
const config: ConfigMessage | undefined = undefined;
const show: ShowMessage | undefined = undefined;
const strings: Strings | undefined = undefined;
const action: TomatonAction | undefined = undefined;
export { onMessage, sayShown, config, show, strings, action, info };
`;
		expect(diagnosticsOfFrontend(frontend)).toEqual([]);
	});

	it.each([
		['a type that is misspelt', "const sent: MessageToSite = { type: 'redy', version: 1 };"],
		['another version', "const sent: MessageToSite = { type: 'ready', version: 2 };"],
		['shown with no number', "const sent: MessageToSite = { type: 'shown' };"],
		['an action without a field the action has', "const sent: MessageToSite = { type: 'action', action: {} };"],
		['a field the action does not have', "const sent: MessageToSite = { type: 'action', action: { count: 2, actor: 2 } };"],
		['an info field the tomaton does not have', "const read = (info: Info): unknown => info.myHand;"],
		['a field show does not have', "const read = (message: ShowMessage): unknown => message.scene;"],
		['an app string the app does not have', "const read = (strings: Strings): string => strings.caption.guess;"],
	])('refuses %s', (_, code) => {
		expect(diagnosticsOfFrontend(`${code}\nexport {};`)).not.toEqual([]);
	});

	it('ends with what the frame tells the site, and a newline', () => {
		expect(PICK_UP_TYPES.endsWith('export type MessageToSite = ReadyMessage | ShownMessage | ActionMessage;\n')).toBe(true);
	});
});
