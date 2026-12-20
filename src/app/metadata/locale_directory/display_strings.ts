/**
 * The validator of `metadata/<directory>/display-strings.json`: the words
 * the site shows for an app on its own pages, before a session starts, for
 * the locales the manifest maps to that directory. The site shows them as
 * text and nothing else.
 *
 * The file of the default locale directory is required. Another locale
 * directory's may be left out, and that directory is then handed the
 * default locale directory's; when it is there it is whole. Either way it
 * names as many agents as the manifest counts.
 */
import { Effect, Schema } from 'effect';
import { countedInWords, type InvalidApp, invalidAt, invalidFile } from '../../../common/failure.ts';
import { type AppFiles, readJsonFile } from '../../../common/app_files.ts';
import { localeDirectoryFilePattern, type Manifest } from '../../manifest.ts';
import { APP_LIMITS } from '../../../limits.ts';

/** Where the display strings of a locale directory are, with the directory's name. */
export const DISPLAY_STRINGS_FILE = localeDirectoryFilePattern('display-strings.json');

export const displayStringsFileOf = (directory: string): string => `metadata/${directory}/display-strings.json`;

/** A name the site shows: a text of 1 to `APP_LIMITS.displayStrings.maxNameLength` characters. */
const DisplayString = Schema.String.check(Schema.isBetweenLength(1, APP_LIMITS.displayStrings.maxNameLength));

/** The form of the display strings. `spec/display-strings.schema.json` is generated from it. */
export const DisplayStrings = Schema.Struct({
	app: DisplayString.annotateKey({ description: "The app's title, in the words of this directory's locales." }),
	agents: Schema.Array(DisplayString).annotateKey({
		description:
			"The name of each agent, in the words of this directory's locales, in the order of their numbers: the first is the name of `schema/agents/0.json`. There are as many as the manifest's `agentCount`, which a JSON Schema of this file alone cannot check.",
	}),
}).annotate({
	title: 'Tomaton display strings',
	description:
		"`metadata/<directory>/display-strings.json` in the tomaton app: the words the site shows for the app on its own pages, for the locales the manifest maps to that directory. The file of the manifest's default locale directory is required; another directory's may be left out, and the default locale directory's is shown in its place.",
});

export type DisplayStrings = typeof DisplayStrings.Type;

/** The display strings in `file`. Fails unless they have their form, with a name for each agent the manifest counts. */
const readDisplayStringsFile = Effect.fnUntraced(function* ({ files, file, manifest }: { readonly files: AppFiles; readonly file: string; readonly manifest: Manifest }) {
	const strings = yield* readJsonFile({ files, file, schema: DisplayStrings });
	if (strings.agents.length !== manifest.agentCount) {
		return yield* invalidAt({
			file,
			path: 'agents',
			message: `has ${countedInWords({ count: strings.agents.length, noun: 'name' })}, and the manifest counts ${countedInWords({ count: manifest.agentCount, noun: 'agent' })}, each with its name in the order of their numbers`,
		});
	}
	return strings;
});

/** The default locale directory's display strings. Fails when they are missing or are not display strings for the manifest's agents. */
export const readDefaultDisplayStrings = ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.Effect<DisplayStrings, InvalidApp> => {
	const file = displayStringsFileOf(manifest.defaultLocaleDirectory);
	if (!files.has(file)) {
		return invalidFile({ file, message: `is missing: the manifest says "${manifest.defaultLocaleDirectory}" is the default locale directory, whose display strings are required` });
	}
	return readDisplayStringsFile({ files, file, manifest });
};

/** The display strings of the locale directory `directory`, which is not the default: its own, or `defaultStrings` when it has none. Fails when its own are not display strings for the manifest's agents. */
export const readOtherDisplayStrings = ({
	files,
	manifest,
	directory,
	defaultStrings,
}: {
	readonly files: AppFiles;
	readonly manifest: Manifest;
	readonly directory: string;
	readonly defaultStrings: DisplayStrings;
}): Effect.Effect<DisplayStrings, InvalidApp> => {
	const file = displayStringsFileOf(directory);
	return files.has(file) ? readDisplayStringsFile({ files, file, manifest }) : Effect.succeed(defaultStrings);
};
