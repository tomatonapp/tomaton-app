/** `metadata/<directory>/display-strings.json`: the words an app is shown with outside its frontend, as plain text. The default locale directory has it, and another that has none is shown with the default's. */
import { Effect, Schema } from 'effect';
import { type AppFiles, type FileOfApp, readJsonOfForm } from '../../app/app_files.ts';
import { countedInWords, ensureNoMistakes, type InvalidApp, invalidFile, type Mistake } from '../../app/failure.ts';
import { localeDirectoryFilePattern, type Manifest } from '../../manifest/manifest.ts';
import type { ConfigFieldsOfApp } from '../../schema/shared/config/read_config_fields.ts';
import { agentFilesOf, INIT_FILE } from '../../schema/shared/files/file_paths.ts';
import { ConfigNames, findConfigNameMistakes } from './config_names.ts';
import { DisplayString } from './display_string.ts';

/** Where the display strings of a locale directory are, with the directory's name. */
export const DISPLAY_STRINGS_FILE = localeDirectoryFilePattern('display-strings.json');

export const displayStringsFileOf = (directory: string): string => `metadata/${directory}/display-strings.json`;

/** The form of the display strings, which their spec is made of. */
export const DisplayStrings = Schema.Struct({
	app: DisplayString.annotateKey({ description: "The app's title, in the words of this directory's locales." }),
	agents: Schema.Array(DisplayString).annotateKey({
		description:
			"The name of each agent, in the words of this directory's locales, in the order of their numbers: the first is the name of `schema/agents/0/`. There are as many as the manifest's `agentCount`, which a JSON Schema of this file alone cannot check.",
	}),
	config: ConfigNames.annotateKey({
		description:
			'The name of each field of the `Config` of `schema/init.json`, by the field, and, for a field that is a choice, the name of each of its values: what the form that chooses the config shows. It names every field and every value and nothing else, which a JSON Schema of this file alone cannot check, and is `{}` for a `Config` with no fields.',
	}),
	agentConfigs: Schema.Array(ConfigNames).annotateKey({
		description:
			"The same for the `Config` of each agent's `init.json`, in the order of their numbers: as many as the manifest's `agentCount`, with `{}` for an agent with nothing to choose.",
	}),
}).annotate({
	title: 'Tomaton display strings',
	description:
		"`metadata/<directory>/display-strings.json` in the tomaton app: the words the app is shown with outside its frontend, for the locales the manifest maps to that directory. The file of the manifest's default locale directory is required; another directory's may be left out, and the default locale directory's is shown in its place.",
});

export type DisplayStrings = typeof DisplayStrings.Type;

interface DisplayStringsAndFields {
	readonly displayStrings: DisplayStrings;
	/** The fields of each `Config` of the app. */
	readonly configFields: ConfigFieldsOfApp;
}

/** What is wrong with how many entries the two lists of agents have. */
const mistakesInCounts = ({ displayStrings: { agents, agentConfigs }, configFields }: DisplayStringsAndFields): ReadonlyArray<Mistake> => {
	const agentCount = configFields.agentConfigs.length;
	const counted = `the manifest counts ${countedInWords({ count: agentCount, noun: 'agent' })}`;
	return [
		...(agents.length === agentCount ? [] : [{ path: 'agents', message: `has ${countedInWords({ count: agents.length, noun: 'name' })}, and ${counted}, each with its name in the order of their numbers` }]),
		...(agentConfigs.length === agentCount ? [] : [{ path: 'agentConfigs', message: `is of ${countedInWords({ count: agentConfigs.length, noun: 'agent' })}, and ${counted}, each with the names of its Config in the order of their numbers` }]),
	];
};

/** What is wrong in the names of each `Config`. */
const mistakesInConfigNames = ({ displayStrings: { config, agentConfigs }, configFields }: DisplayStringsAndFields): ReadonlyArray<Mistake> => [
	...findConfigNameMistakes({ path: 'config', names: config, fields: configFields.config, initFile: INIT_FILE }),
	...configFields.agentConfigs.flatMap((fields, number) =>
		findConfigNameMistakes({ path: `agentConfigs.${number}`, names: agentConfigs[number] ?? {}, fields, initFile: agentFilesOf(number).init })),
];

/** Refuses display strings of another form, without a name for each agent, or without one for each field and value of each `Config`. */
const checkDisplayStringsFile = Effect.fn(function* ({ files, file, configFields }: FileOfApp & { readonly configFields: ConfigFieldsOfApp }): Effect.fn.Return<void, InvalidApp> {
	const displayStrings = yield* readJsonOfForm({ files, file, form: DisplayStrings });
	yield* ensureNoMistakes({ file, mistakes: mistakesInCounts({ displayStrings, configFields }) });
	yield* ensureNoMistakes({ file, mistakes: mistakesInConfigNames({ displayStrings, configFields }) });
});

/** Refuses an app whose default locale directory has no display strings, or has wrong ones. */
export const checkDefaultDisplayStrings = ({ files, manifest: { defaultLocaleDirectory }, configFields }: {
	readonly files: AppFiles;
	readonly manifest: Manifest;
	readonly configFields: ConfigFieldsOfApp;
}): Effect.Effect<void, InvalidApp> => {
	const file = displayStringsFileOf(defaultLocaleDirectory);
	return files.has(file)
		? checkDisplayStringsFile({ files, file, configFields })
		: invalidFile({ file, message: `is missing: the manifest says "${defaultLocaleDirectory}" is the default locale directory, whose display strings are required` });
};

/** Refuses wrong display strings of `directory`, which is not the default and may have none. */
export const checkOtherDisplayStrings = ({ files, directory, configFields }: { readonly files: AppFiles; readonly directory: string; readonly configFields: ConfigFieldsOfApp }): Effect.Effect<void, InvalidApp> => {
	const file = displayStringsFileOf(directory);
	return files.has(file) ? checkDisplayStringsFile({ files, file, configFields }) : Effect.void;
};
