/** What the tests of the manifest, the metadata and the frontend share: an app as far as those, with two agents and two locale directories, as it is or with files changed in it. */
import { Effect } from 'effect';
import type { AppFiles } from '../app/app_files.ts';
import type { InvalidApp } from '../app/failure.ts';
import type { Manifest } from '../manifest/manifest.ts';
import type { ConfigFieldsOfApp } from '../schema/shared/config/read_config_fields.ts';
import { refusalOf } from '../schema/sync/test/making.ts';
import { bytesOf, jsonBytesOf, pngOf } from './bytes.ts';

export { jsonBytesOf, pngOf } from './bytes.ts';

export const MANIFEST: Manifest = {
	schemaVersion: 3,
	type: 'sync',
	actors: { min: 2, max: 5 },
	agentCount: 2,
	localeDirectories: { 'en-US': 'en', 'en-GB': 'en', 'ja-JP': 'ja' },
	defaultLocaleDirectory: 'en',
};
const ENGLISH_DISPLAY_STRINGS = { app: 'Stones', agents: ['Takes the most', 'Also takes the most'], config: {}, agentConfigs: [{}, {}] };
export const ENGLISH_APP_STRINGS = { caption: { take: '{actor} takes {count}', pass: '{actor} passes' }, sizes: ['small', 'large'] };
const ENGLISH_DESCRIPTION = '# Stones\n\n![The pile](images/pile.png)\n\nWhoever takes the last stone has the best score.\n';
const JAPANESE_DISPLAY_STRINGS = { app: '石取り', agents: ['いちばん多く取る', 'これも多く取る'], config: {}, agentConfigs: [{}, {}] };
export const JAPANESE_APP_STRINGS = { caption: { take: '{actor}が{count}個取る', pass: '{actor}はパス' }, sizes: ['小', '大'] };
const JAPANESE_DESCRIPTION = '# 石取り\n\n![石の山](images/pile-ja.png)\n';

/** The fields of each `Config` of the app, which has none. */
export const NO_CONFIG_FIELDS: ConfigFieldsOfApp = { config: [], agentConfigs: [[], []] };

const APP: Readonly<Record<string, Uint8Array>> = {
	'manifest.json': jsonBytesOf(MANIFEST),
	'metadata/images/pile.png': pngOf({ width: 640, height: 480 }),
	'metadata/images/pile-ja.png': pngOf({ width: 640, height: 480 }),
	'metadata/app-icon.png': pngOf({ width: 256, height: 256 }),
	'metadata/agent-icons/0.png': pngOf({ width: 64, height: 64 }),
	'metadata/agent-icons/1.png': pngOf({ width: 128, height: 128 }),
	'metadata/en/display-strings.json': jsonBytesOf(ENGLISH_DISPLAY_STRINGS),
	'metadata/en/app-strings.json': jsonBytesOf(ENGLISH_APP_STRINGS),
	'metadata/en/description.md': bytesOf(ENGLISH_DESCRIPTION),
	'metadata/ja/display-strings.json': jsonBytesOf(JAPANESE_DISPLAY_STRINGS),
	'metadata/ja/app-strings.json': jsonBytesOf(JAPANESE_APP_STRINGS),
	'metadata/ja/description.md': bytesOf(JAPANESE_DESCRIPTION),
	'frontend/script.js': bytesOf('document.body.textContent = "Stones";\n'),
	'frontend/styles.css': bytesOf('body { margin: 0; }\n'),
};

/** Files put into an app by their paths, or taken out of it where they are `undefined`. */
export type Changes = Readonly<Record<string, Uint8Array | undefined>>;

/** The app with `changes` made to it. */
export const changedApp = (changes: Changes = {}): AppFiles =>
	new Map(Object.entries({ ...APP, ...changes }).flatMap(([file, bytes]) => (bytes === undefined ? [] : [[file, bytes] as const])));

/** What a check refuses, as plain data, and `undefined` when it refuses nothing. */
export const refusalOrNone = (check: Effect.Effect<unknown, InvalidApp>) =>
	Effect.runSync(Effect.isSuccess(check)) ? undefined : refusalOf(check);
