/** Reads the words of an app out of its locale directories, for whoever shows it: the site, or a page of the devkit. */
import { Effect } from 'effect';
import { type AppFiles, readJson, readJsonOfForm, readText } from '../app/app_files.ts';
import type { InvalidApp } from '../app/failure.ts';
import { localeDirectoryNamesOf, type Manifest } from '../manifest/manifest.ts';
import { type AppStrings, appStringsFileOf } from './locale_directory/app_strings.ts';
import { descriptionFileOf } from './locale_directory/description.ts';
import { DisplayStrings, displayStringsFileOf } from './locale_directory/display_strings.ts';

/** What an app says in one locale directory. */
export interface LocaleDirectory {
	/** The directory's own, or the default locale directory's. */
	readonly displayStrings: DisplayStrings;
	/** The directory's own, or the default locale directory's, or an empty object when the app has none. */
	readonly appStrings: AppStrings;
	/** In Markdown. */
	readonly description: string;
}

interface WordsOfApp {
	readonly files: AppFiles;
	readonly manifest: Manifest;
}

/** The file that `fileOf` names in `directory`, or in the default locale directory when `directory` has none. */
const ownOrDefaultFile = ({ files, manifest: { defaultLocaleDirectory }, directory, fileOf }: WordsOfApp & { readonly directory: string; readonly fileOf: (directory: string) => string }): string =>
	files.has(fileOf(directory)) ? fileOf(directory) : fileOf(defaultLocaleDirectory);

/** Gives the app strings shown for `directory`, whose form is trusted, and an empty object for an app that has none. */
const readAppStrings = ({ files, manifest, directory }: WordsOfApp & { readonly directory: string }): Effect.Effect<AppStrings, InvalidApp> => {
	const file = ownOrDefaultFile({ files, manifest, directory, fileOf: appStringsFileOf });
	return files.has(file) ? readJson({ files, file }).pipe(Effect.map((value) => value as AppStrings)) : Effect.succeed({});
};

const readLocaleDirectory = Effect.fn(function* ({ files, manifest, directory }: WordsOfApp & { readonly directory: string }): Effect.fn.Return<LocaleDirectory, InvalidApp> {
	const displayStringsFile = ownOrDefaultFile({ files, manifest, directory, fileOf: displayStringsFileOf });
	return {
		displayStrings: yield* readJsonOfForm({ files, file: displayStringsFile, form: DisplayStrings }),
		appStrings: yield* readAppStrings({ files, manifest, directory }),
		description: yield* readText({ files, file: descriptionFileOf(directory) }),
	};
});

/** Gives what an app says in each locale directory, by the directory's name, the default first. The files are those of an app that was validated: a mistake in them may pass. */
export const readLocaleDirectories = Effect.fn(function* ({ files, manifest }: WordsOfApp): Effect.fn.Return<ReadonlyMap<string, LocaleDirectory>, InvalidApp> {
	const directories = yield* Effect.forEach(localeDirectoryNamesOf(manifest), (directory) =>
		readLocaleDirectory({ files, manifest, directory }).pipe(Effect.map((read) => [directory, read] as const)));
	return new Map(directories);
});
