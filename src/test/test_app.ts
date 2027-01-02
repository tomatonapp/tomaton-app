/**
 * What the tests of other packages take by the entry
 * `@tomatonapp/tomaton-app/test`: three small apps, as the JSON of their
 * `schema/` and as the files of whole valid apps.
 */
import type { AppFiles } from '../app/app_files.ts';
import type { Manifest } from '../manifest/manifest.ts';
import { bytesOf, jsonBytesOf, pngOf } from './bytes.ts';
import { pickUp } from './pick_up.ts';
import type { TestApp } from './schema_json.ts';

export { allAtOnce, nameNumber } from './all_at_once.ts';
export { bytesOf, jsonBytesOf, pngOf } from './bytes.ts';
export { guess, ownNumber } from './own_number.ts';
export { PASS, pickUp, take } from './pick_up.ts';
export { type Draft, nothingToChoose, type TestAgent, type TestApp } from './schema_json.ts';

/** The manifest of the whole Pick Up. */
export const MANIFEST: Manifest = {
	schemaVersion: 3,
	type: 'sync',
	actors: { min: 2, max: 4 },
	agentCount: 2,
	localeDirectories: { 'en-US': 'en', 'en-GB': 'en', 'ja-JP': 'ja' },
	defaultLocaleDirectory: 'en',
};
export const ENGLISH_DISPLAY_STRINGS = { app: 'Pick Up', agents: ['Takes one', 'Fails'], config: {}, agentConfigs: [{}, {}] } as const;
export const ENGLISH_APP_STRINGS = { caption: { take: '{actor} takes {count}', pass: '{actor} passes' }, suits: ['hearts', 'spades'] } as const;
export const ENGLISH_DESCRIPTION = '# Pick Up\n\nOne after another, each actor takes up to three cards from a shuffled deck, or passes.\n\n![The table, with the deck and each hand](images/table.png)\n\nThe ranks of the cards you take are your score.\n';
export const JAPANESE_DISPLAY_STRINGS = { app: 'ピックアップ', agents: ['1枚取る', '失敗する'], config: {}, agentConfigs: [{}, {}] } as const;
export const JAPANESE_APP_STRINGS = { caption: { take: '{actor}が{count}枚取る', pass: '{actor}はパス' }, suits: ['ハート', 'スペード'] } as const;
export const JAPANESE_DESCRIPTION = '# ピックアップ\n\n![テーブルと山札、各アクターの手札](images/table-ja.png)\n';

const schemaFilesOf = ({ main, init, initialContext, defaultConfig, agents }: TestApp): ReadonlyArray<readonly [string, Uint8Array]> => [
	['schema/main.json', jsonBytesOf(main)],
	['schema/init.json', jsonBytesOf(init)],
	['schema/initial-context.json', jsonBytesOf(initialContext)],
	['schema/default-config.json', jsonBytesOf(defaultConfig)],
	...agents.flatMap(({ agent, init: initOfAgent, initialContext: contextOfAgent, defaultConfig: defaultConfigOfAgent }, number) => [
		[`schema/agents/${number}/agent.json`, jsonBytesOf(agent)] as const,
		[`schema/agents/${number}/init.json`, jsonBytesOf(initOfAgent)] as const,
		[`schema/agents/${number}/initial-context.json`, jsonBytesOf(contextOfAgent)] as const,
		[`schema/agents/${number}/default-config.json`, jsonBytesOf(defaultConfigOfAgent)] as const,
	]),
];

const iconsOf = ({ agents }: TestApp): ReadonlyArray<readonly [string, Uint8Array]> => [
	['metadata/app-icon.png', pngOf({ width: 256, height: 256 })],
	...agents.map((_, number) => [`metadata/agent-icons/${number}.png`, pngOf({ width: 64, height: 64 })] as const),
];

/** The files of a whole valid app of `app`, for 2 to 4 actors, with one locale directory and nothing that an app may leave out. */
export const wholeAppOf = (app: TestApp): Map<string, Uint8Array> =>
	new Map([
		['manifest.json', jsonBytesOf({ ...MANIFEST, agentCount: app.agents.length, localeDirectories: { 'en-US': 'en' } } satisfies Manifest)],
		...schemaFilesOf(app),
		...iconsOf(app),
		['metadata/en/display-strings.json', jsonBytesOf({
			app: app.title,
			agents: app.agents.map(({ name }) => name),
			config: app.configNames,
			agentConfigs: app.agents.map(({ configNames }) => configNames),
		})],
		['metadata/en/description.md', bytesOf(`# ${app.title}\n`)],
		['frontend/script.js', bytesOf(`document.body.textContent = ${JSON.stringify(app.title)};\n`)],
	]);

/** The files of a whole valid app of Pick Up that has everything an app may: two locale directories, English (en-US and en-GB) and Japanese (ja-JP), each with app strings and a picture, and styles. */
export const validApp = (): Map<string, Uint8Array> =>
	new Map([
		...wholeAppOf(pickUp()),
		['manifest.json', jsonBytesOf(MANIFEST)],
		['metadata/images/table.png', pngOf({ width: 640, height: 480 })],
		['metadata/images/table-ja.png', pngOf({ width: 640, height: 480 })],
		['metadata/en/display-strings.json', jsonBytesOf(ENGLISH_DISPLAY_STRINGS)],
		['metadata/en/app-strings.json', jsonBytesOf(ENGLISH_APP_STRINGS)],
		['metadata/en/description.md', bytesOf(ENGLISH_DESCRIPTION)],
		['metadata/ja/display-strings.json', jsonBytesOf(JAPANESE_DISPLAY_STRINGS)],
		['metadata/ja/app-strings.json', jsonBytesOf(JAPANESE_APP_STRINGS)],
		['metadata/ja/description.md', bytesOf(JAPANESE_DESCRIPTION)],
		['frontend/styles.css', bytesOf('body { margin: 0; }\n')],
	]);

/** `validApp` with each file of `changes` put in, or taken out where it is `undefined`. */
export const changedApp = (changes: Readonly<Record<string, Uint8Array | undefined>>): AppFiles =>
	new Map(Object.entries({ ...Object.fromEntries(validApp()), ...changes }).flatMap(([file, bytes]) => (bytes === undefined ? [] : [[file, bytes] as const])));
