/**
 * The validator of `metadata/agent-icons/<n>.png`: the icon of an agent, made
 * by whoever makes the app, named by the agent's number. The site shows it on
 * its own pages and hands it to the frame with the actors' names.
 *
 * Every agent has its icon: there is one for each number from 0 to the
 * manifest's `agentCount` - 1 and no other, as there is one agent file. Each is
 * a square PNG within `APP_LIMITS.agentIcons`: how much it takes, and how
 * many pixels a side.
 */
import { Effect } from 'effect';
import { countedInWords, type InvalidApp, invalidFile } from '../../../common/failure.ts';
import { filesMatching, type AppFiles } from '../../../common/app_files.ts';
import { checkSquarePngFile } from '../../../common/png.ts';
import { APP_LIMITS } from '../../../limits.ts';
import type { Manifest } from '../../manifest.ts';
import { NUMBER_PATTERN } from '../../schema/agents/agent.ts';

/** Where an agent's icon is, with the agent's number. */
export const AGENT_ICON_FILE = new RegExp(`^metadata/agent-icons/${NUMBER_PATTERN}\\.png$`);

export const agentIconFileOf = (number: number): string => `metadata/agent-icons/${number}.png`;

/** Fails at the icon of the first agent, by its number, that has none. */
const checkEveryAgentHasIcon = ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.Effect<void, InvalidApp> => {
	let number = 0;
	while (number < manifest.agentCount && files.has(agentIconFileOf(number))) {
		number++;
	}
	return number < manifest.agentCount ? invalidFile({ file: agentIconFileOf(number), message: `is missing: every agent has its icon, a PNG named by its number` }) : Effect.void;
};

/** Fails unless the icon in `file` is of an agent of the app, and a square PNG small enough. */
const checkAgentIcon = Effect.fnUntraced(function* ({ files, file, manifest }: { readonly files: AppFiles; readonly file: string; readonly manifest: Manifest }) {
	const number = Number(AGENT_ICON_FILE.exec(file)?.[1]);
	if (!(number < manifest.agentCount)) {
		return yield* invalidFile({ file, message: `is the icon of no agent of the app: the manifest counts ${countedInWords({ count: manifest.agentCount, noun: 'agent' })}, and an icon is named by an agent's number` });
	}
	yield* checkSquarePngFile({ files, file, maxBytes: APP_LIMITS.agentIcons.maxBytes, maxSide: APP_LIMITS.agentIcons.maxSide, whatItIs: "an agent's icon" });
});

/** Fails unless every agent has its icon, and every icon is of an agent of the app and a square PNG small enough: at the first that is missing, and then at the first that is wrong. */
export const checkAgentIcons = Effect.fnUntraced(function* ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }) {
	yield* checkEveryAgentHasIcon({ files, manifest });
	yield* Effect.forEach(filesMatching({ files, place: AGENT_ICON_FILE }), (file) => checkAgentIcon({ files, file, manifest }), { discard: true });
});
