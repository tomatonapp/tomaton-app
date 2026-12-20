/**
 * The validator of `schema/agents/<n>.json`, the agents, each by its number
 * from 0. There is one file for each number from 0 to the manifest's
 * `agentCount` - 1 and no other, and each is checked with `readAgent`, the tomaton
 * format's own check, against the tomaton; what that refuses is passed on as
 * a failure of the agent's file.
 */
import { readAgent, type ValidTomaton, type ValidAgent } from '@tomatonapp/tomaton';
import { Effect } from 'effect';
import { countedInWords, InvalidApp, invalidFile } from '../../../common/failure.ts';
import { filesMatching, type AppFiles, readJson } from '../../../common/app_files.ts';
import type { Manifest } from '../../manifest.ts';

/** How the number of an agent is written in a file name: 0, 1, 2, ..., with no 0 in front. An agent's icon is named the same way. */
export const NUMBER_PATTERN = '(0|[1-9][0-9]*)';

/** Where an agent is, with its number. */
export const AGENT_FILE = new RegExp(`^schema/agents/${NUMBER_PATTERN}\\.json$`);

export const agentFileOf = (number: number): string => `schema/agents/${number}.json`;

/** The number of each agent file of the app, in order. */
const agentNumbersOf = (files: AppFiles): ReadonlyArray<number> =>
	filesMatching({ files, place: AGENT_FILE })
		.map((file) => Number(AGENT_FILE.exec(file)?.[1]))
		.sort((one, other) => one - other);

/** The lowest number that is not one of `numbers`. */
const lowestNumberMissingFrom = (numbers: ReadonlyArray<number>): number => {
	const present = new Set(numbers);
	let number = 0;
	while (present.has(number)) {
		number++;
	}
	return number;
};

/** What the manifest says of the agents, said to whoever gave another number of them. */
const agentCountInWords = (agentCount: number): string => {
	if (agentCount === 0) {
		return 'the manifest counts no agents';
	}
	return `the manifest counts ${countedInWords({ count: agentCount, noun: 'agent' })}, numbered ${agentCount === 1 ? '0' : `0 to ${agentCount - 1}`}`;
};

/** Fails unless `schema/agents/` holds `<n>.json` for each n from 0 to `agentCount` - 1, and no other. */
export const checkAgentFiles = ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.Effect<void, InvalidApp> => {
	const numbers = agentNumbersOf(files);
	const beyond = numbers.find((number) => number >= manifest.agentCount);
	if (beyond !== undefined) {
		return invalidFile({ file: agentFileOf(beyond), message: `is not an agent of the app: ${agentCountInWords(manifest.agentCount)}` });
	}
	const missing = lowestNumberMissingFrom(numbers);
	return missing < manifest.agentCount ? invalidFile({ file: agentFileOf(missing), message: `is missing: ${agentCountInWords(manifest.agentCount)}` }) : Effect.void;
};

/** The agent numbered `number`, checked for `tomaton`. Fails with what `readAgent` refuses, as a failure of its file. */
const readAgentFile = Effect.fnUntraced(function* ({ files, tomaton, number }: { readonly files: AppFiles; readonly tomaton: ValidTomaton; readonly number: number }) {
	const file = agentFileOf(number);
	const input = yield* readJson({ files, file });
	return yield* readAgent({ tomaton, input }).pipe(Effect.mapError(({ reasons }) => new InvalidApp({ file, reasons })));
});

/** Every agent of the app, by its number, checked for `tomaton`. `checkAgentFiles` has made sure the files are those the manifest counts. */
export const readAgents = ({ files, tomaton }: { readonly files: AppFiles; readonly tomaton: ValidTomaton }): Effect.Effect<ReadonlyArray<ValidAgent>, InvalidApp> =>
	Effect.forEach(agentNumbersOf(files), (number) => readAgentFile({ files, tomaton, number }));
