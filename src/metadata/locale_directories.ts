/** The locale directories, `metadata/<directory>/`: that they are those the manifest names, and the three files of each. */
import { Effect } from 'effect';
import type { AppFiles } from '../app/app_files.ts';
import { type InvalidApp, invalidFile } from '../app/failure.ts';
import { localeDirectoryNamesOf, localesOf, type Manifest } from '../manifest/manifest.ts';
import type { ConfigFieldsOfApp } from '../schema/shared/config/read_config_fields.ts';
import { APP_STRINGS_FILE, type AppStrings, checkOtherAppStrings, readDefaultAppStrings } from './locale_directory/app_strings.ts';
import { checkDescription, DESCRIPTION_FILE } from './locale_directory/description.ts';
import { checkDefaultDisplayStrings, checkOtherDisplayStrings, DISPLAY_STRINGS_FILE } from './locale_directory/display_strings.ts';

/** What the locale directories are checked with. */
interface WordsOfApp {
	readonly files: AppFiles;
	readonly manifest: Manifest;
}

/** The patterns of the files of a locale directory, each with the directory's name. */
export const LOCALE_DIRECTORY_FILES = [DISPLAY_STRINGS_FILE, APP_STRINGS_FILE, DESCRIPTION_FILE];

/** The name of every locale directory the app has a file in, in the order they sort. */
const directoriesPresentIn = (files: AppFiles): ReadonlyArray<string> =>
	[...new Set([...files.keys()].flatMap((file) => LOCALE_DIRECTORY_FILES.flatMap((place) => place.exec(file)?.[1] ?? [])))].sort();

/** Refuses an app that lacks a locale directory the manifest names, or has one it does not name. */
const checkDirectoriesNamed = ({ files, manifest }: WordsOfApp): Effect.Effect<void, InvalidApp> => {
	const named = localeDirectoryNamesOf(manifest);
	const present = directoriesPresentIn(files);
	const missing = named.find((directory) => !present.includes(directory));
	if (missing !== undefined) {
		return invalidFile({ file: `metadata/${missing}/`, message: `is missing: the manifest maps ${localesOf({ manifest, directory: missing }).join(', ')} to it` });
	}
	const unnamed = present.find((directory) => !named.includes(directory));
	return unnamed === undefined
		? Effect.void
		: invalidFile({ file: `metadata/${unnamed}/`, message: 'is a locale directory the manifest does not name: every folder of metadata/ but images/ and agent-icons/ is the directory of a locale of localeDirectories' });
};

/** Refuses a `directory`, which is not the default, with a file that is wrong. */
const checkOtherLocaleDirectory = Effect.fn(function* ({ files, directory, configFields, defaultAppStrings }: {
	readonly files: AppFiles;
	readonly directory: string;
	readonly configFields: ConfigFieldsOfApp;
	readonly defaultAppStrings: AppStrings | undefined;
}): Effect.fn.Return<void, InvalidApp> {
	yield* checkOtherDisplayStrings({ files, directory, configFields });
	yield* checkOtherAppStrings({ files, directory, defaultAppStrings });
	yield* checkDescription({ files, directory });
});

/** Refuses an app whose locale directories are not those of the manifest, or have a file that is wrong. */
export const checkLocaleDirectories = Effect.fn(function* ({ files, manifest, configFields }: WordsOfApp & { readonly configFields: ConfigFieldsOfApp }): Effect.fn.Return<void, InvalidApp> {
	yield* checkDirectoriesNamed({ files, manifest });
	yield* checkDefaultDisplayStrings({ files, manifest, configFields });
	const defaultAppStrings = yield* readDefaultAppStrings({ files, manifest });
	yield* checkDescription({ files, directory: manifest.defaultLocaleDirectory });
	const otherDirectories = localeDirectoryNamesOf(manifest).slice(1);
	yield* Effect.forEach(otherDirectories, (directory) => checkOtherLocaleDirectory({ files, directory, configFields, defaultAppStrings }), { discard: true });
});
