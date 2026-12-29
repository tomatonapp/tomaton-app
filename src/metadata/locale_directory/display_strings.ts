/** `metadata/<directory>/display-strings.json`: the words an app is shown with outside its frontend, as plain text. The default locale directory has it, and another that has none is shown with the default's. */
import { Effect, Schema } from 'effect';
import { type AppFiles, type FileOfApp, readJsonOfForm } from '../../app/app_files.ts';
import { countedInWords, type InvalidApp, invalidAt, invalidFile } from '../../app/failure.ts';
import { APP_LIMITS } from '../../app/limits.ts';
import { localeDirectoryFilePattern, type Manifest } from '../../manifest/manifest.ts';

/** Where the display strings of a locale directory are, with the directory's name. */
export const DISPLAY_STRINGS_FILE = localeDirectoryFilePattern('display-strings.json');

export const displayStringsFileOf = (directory: string): string => `metadata/${directory}/display-strings.json`;

const DisplayString = Schema.String.check(Schema.isBetweenLength(1, APP_LIMITS.displayStrings.maxNameLength));

/** The form of the display strings, which their spec is made of. */
export const DisplayStrings = Schema.Struct({
	app: DisplayString.annotateKey({ description: "The app's title, in the words of this directory's locales." }),
	agents: Schema.Array(DisplayString).annotateKey({
		description:
			"The name of each agent, in the words of this directory's locales, in the order of their numbers: the first is the name of `schema/agents/0/`. There are as many as the manifest's `agentCount`, which a JSON Schema of this file alone cannot check.",
	}),
}).annotate({
	title: 'Tomaton display strings',
	description:
		"`metadata/<directory>/display-strings.json` in the tomaton app: the words the app is shown with outside its frontend, for the locales the manifest maps to that directory. The file of the manifest's default locale directory is required; another directory's may be left out, and the default locale directory's is shown in its place.",
});

export type DisplayStrings = typeof DisplayStrings.Type;

/** Refuses display strings of another form, or without a name for each agent. */
const checkDisplayStringsFile = Effect.fn(function* ({ files, file, agentCount }: FileOfApp & { readonly agentCount: number }): Effect.fn.Return<void, InvalidApp> {
	const { agents } = yield* readJsonOfForm({ files, file, form: DisplayStrings });
	if (agents.length !== agentCount) {
		return yield* invalidAt({
			file,
			path: 'agents',
			message: `has ${countedInWords({ count: agents.length, noun: 'name' })}, and the manifest counts ${countedInWords({ count: agentCount, noun: 'agent' })}, each with its name in the order of their numbers`,
		});
	}
});

/** Refuses an app whose default locale directory has no display strings, or has wrong ones. */
export const checkDefaultDisplayStrings = ({ files, manifest: { defaultLocaleDirectory, agentCount } }: {
	readonly files: AppFiles;
	readonly manifest: Manifest;
}): Effect.Effect<void, InvalidApp> => {
	const file = displayStringsFileOf(defaultLocaleDirectory);
	return files.has(file)
		? checkDisplayStringsFile({ files, file, agentCount })
		: invalidFile({ file, message: `is missing: the manifest says "${defaultLocaleDirectory}" is the default locale directory, whose display strings are required` });
};

/** Refuses wrong display strings of `directory`, which is not the default and may have none. */
export const checkOtherDisplayStrings = ({ files, directory, agentCount }: { readonly files: AppFiles; readonly directory: string; readonly agentCount: number }): Effect.Effect<void, InvalidApp> => {
	const file = displayStringsFileOf(directory);
	return files.has(file) ? checkDisplayStringsFile({ files, file, agentCount }) : Effect.void;
};
