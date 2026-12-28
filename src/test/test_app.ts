/**
 * What the tests of `src/` share, and the tests of other packages take by the
 * entry `@tomatonapp/tomaton-app/test`: a small valid app, made in memory from
 * Pick Up and its agent (`@tomatonapp/tomaton-v1/test`); ways to change one file of
 * it; a PNG of any size; and what a check failed with.
 */
import { pickUp, taker } from '@tomatonapp/tomaton-v1/test';
import { Effect } from 'effect';
import type { InvalidApp } from '../common/failure.ts';
import type { AppFiles } from '../common/app_files.ts';
import type { Manifest } from '../app/manifest.ts';

/** The text of a value as JSON, indented with tabs, as an author writes it. */
const jsonTextOf = (value: unknown): string => `${JSON.stringify(value, null, '\t')}\n`;

/** Pick Up's tomaton and its agent, as an author writes them. */
export const PICK_UP_TEXT = jsonTextOf(pickUp());
export const TAKER_TEXT = jsonTextOf(taker());

/** The bytes of a text, in UTF-8. */
export const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

/** The bytes of a value as JSON, indented with tabs. */
export const jsonBytesOf = (value: unknown): Uint8Array => bytesOf(jsonTextOf(value));

/** The bytes of a PNG of `width` by `height` pixels as far as its header goes, with `padding` bytes after it, to make a file of any size. Nothing here decodes more of a PNG than its header. */
export const pngOf = ({ width, height, padding = 0 }: { readonly width: number; readonly height: number; readonly padding?: number }): Uint8Array => {
	const bytes = new Uint8Array(33 + padding);
	bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
	const header = new DataView(bytes.buffer);
	header.setUint32(16, width);
	header.setUint32(20, height);
	bytes.set([8, 6, 0, 0, 0], 24);
	return bytes;
};

export const MANIFEST: Manifest = { schemaVersion: 1, agentCount: 2, localeDirectories: { 'en-US': 'en', 'en-GB': 'en', 'ja-JP': 'ja' }, defaultLocaleDirectory: 'en' };
export const ENGLISH_DISPLAY_STRINGS = { app: 'Pick Up', agents: ['Takes the most', 'Also takes the most'] } as const;
export const ENGLISH_APP_STRINGS = { caption: { take: '{actor} takes {count}', pass: '{actor} passes' }, suits: ['hearts', 'spades'] } as const;
export const ENGLISH_DESCRIPTION = '# Pick Up\n\nIn turn, each actor takes up to three cards from a shuffled deck, or passes.\n\n![The table, with the deck and each hand](images/table.png)\n\nThe ranks of the cards you take are your score.\n';
export const JAPANESE_DISPLAY_STRINGS = { app: 'ピックアップ', agents: ['いちばん多く取る', 'これも多く取る'] } as const;
export const JAPANESE_APP_STRINGS = { caption: { take: '{actor}が{count}枚取る', pass: '{actor}はパス' }, suits: ['ハート', 'スペード'] } as const;
export const JAPANESE_DESCRIPTION = '# ピックアップ\n\n![テーブルと山札、各アクターの手札](images/table-ja.png)\n';

/** A valid app of Pick Up, with two agents (the same agent twice), two locale directories, English (en-US and en-GB) and Japanese (ja-JP), a picture for each, the app's icon and an icon for each agent. */
export const validApp = (): Map<string, Uint8Array> =>
	new Map([
		['manifest.json', jsonBytesOf(MANIFEST)],
		['schema/tomaton.json', bytesOf(PICK_UP_TEXT)],
		['schema/agents/0.json', bytesOf(TAKER_TEXT)],
		['schema/agents/1.json', bytesOf(TAKER_TEXT)],
		['metadata/images/table.png', pngOf({ width: 640, height: 480 })],
		['metadata/images/table-ja.png', pngOf({ width: 640, height: 480 })],
		['metadata/app-icon.png', pngOf({ width: 256, height: 256 })],
		['metadata/agent-icons/0.png', pngOf({ width: 64, height: 64 })],
		['metadata/agent-icons/1.png', pngOf({ width: 128, height: 128 })],
		['metadata/en/display-strings.json', jsonBytesOf(ENGLISH_DISPLAY_STRINGS)],
		['metadata/en/app-strings.json', jsonBytesOf(ENGLISH_APP_STRINGS)],
		['metadata/en/description.md', bytesOf(ENGLISH_DESCRIPTION)],
		['metadata/ja/display-strings.json', jsonBytesOf(JAPANESE_DISPLAY_STRINGS)],
		['metadata/ja/app-strings.json', jsonBytesOf(JAPANESE_APP_STRINGS)],
		['metadata/ja/description.md', bytesOf(JAPANESE_DESCRIPTION)],
		['frontend/script.js', bytesOf('document.body.textContent = "Pick Up";\n')],
		['frontend/styles.css', bytesOf('body { margin: 0; }\n')],
	]);

/** The valid app with each file of `changes` put in, or taken out where it is `undefined`. */
export const changedApp = (changes: Readonly<Record<string, Uint8Array | undefined>>): AppFiles => {
	const files = validApp();
	for (const [file, bytes] of Object.entries(changes)) {
		if (bytes === undefined) {
			files.delete(file);
		} else {
			files.set(file, bytes);
		}
	}
	return files;
};

/** What `effect` failed with, or `undefined` when it succeeded. */
export const failureOf = <A>(effect: Effect.Effect<A, InvalidApp>): InvalidApp | undefined =>
	Effect.runSync(effect.pipe(Effect.match({ onFailure: (failure): InvalidApp | undefined => failure, onSuccess: () => undefined })));

/** What `effect` failed with as the file and the reasons, for comparing; `undefined` when it succeeded. */
export const refusalOf = <A>(effect: Effect.Effect<A, InvalidApp>) => {
	const failure = failureOf(effect);
	return failure === undefined ? undefined : { file: failure.file, reasons: failure.reasons };
};

/** What `effect` succeeded with. Throws, failing the test, when it failed. */
export const valueOf = <A>(effect: Effect.Effect<A, InvalidApp>): A => Effect.runSync(effect);
