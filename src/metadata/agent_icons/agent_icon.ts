/** `metadata/agent-icons/<n>.png`: the icon of each agent, named by the agent's number. There is one for every agent and no other. */
import { Effect } from 'effect';
import { type AppFiles, type FileOfApp, filesMatching } from '../../app/app_files.ts';
import { countedInWords, type InvalidApp, invalidFile } from '../../app/failure.ts';
import { APP_LIMITS } from '../../app/limits.ts';
import { checkSquarePngFile } from '../png.ts';

/** Where an agent's icon is, with the agent's number, which has no 0 in front. */
export const AGENT_ICON_FILE = /^metadata\/agent-icons\/(0|[1-9][0-9]*)\.png$/;

export const agentIconFileOf = (number: number): string => `metadata/agent-icons/${number}.png`;

interface IconsOfAgents {
	readonly files: AppFiles;
	/** How many agents the manifest counts. */
	readonly agentCount: number;
}

const checkEveryAgentHasIcon = ({ files, agentCount }: IconsOfAgents): Effect.Effect<void, InvalidApp> => {
	const missing = Array.from({ length: agentCount }, (_, number) => agentIconFileOf(number)).find((file) => !files.has(file));
	return missing === undefined ? Effect.void : invalidFile({ file: missing, message: 'is missing: every agent has its icon, a PNG named by its number' });
};

/** Refuses an icon that is of no agent, or is no square PNG small enough. */
const checkAgentIcon = ({ files, file, agentCount }: IconsOfAgents & FileOfApp): Effect.Effect<void, InvalidApp> =>
	Number(AGENT_ICON_FILE.exec(file)?.[1]) < agentCount
		? checkSquarePngFile({ files, file, ...APP_LIMITS.agentIcons, whatItIs: "an agent's icon" })
		: invalidFile({ file, message: `is the icon of no agent of the app: the manifest counts ${countedInWords({ count: agentCount, noun: 'agent' })}, and an icon is named by an agent's number` });

/** Refuses an app with an agent that has no icon, and one with an icon that is wrong. */
export const checkAgentIcons = Effect.fn(function* ({ files, agentCount }: IconsOfAgents): Effect.fn.Return<void, InvalidApp> {
	yield* checkEveryAgentHasIcon({ files, agentCount });
	yield* Effect.forEach(filesMatching({ files, place: AGENT_ICON_FILE }), (file) => checkAgentIcon({ files, file, agentCount }), { discard: true });
});
