/**
 * What an app says in each locale directory, `metadata/<directory>/`:
 * that the folders of `metadata/` are those the manifest names in
 * `localeDirectories`, both ways, and the three files of each, read by its
 * own validator (`app/metadata/locale_directory/`) and put together,
 * the default locale directory first.
 *
 * Which directory a person is shown is the site's to work out, from the
 * manifest's map.
 */
import { Effect } from 'effect';
import { type InvalidApp, invalidFile } from './common/failure.ts';
import type { AppFiles } from './common/app_files.ts';
import { localeDirectoryNamesOf, localesOf, type Manifest } from './app/manifest.ts';
import { DISPLAY_STRINGS_FILE, type DisplayStrings, readDefaultDisplayStrings, readOtherDisplayStrings } from './app/metadata/locale_directory/display_strings.ts';
import { APP_STRINGS_FILE, type AppStrings, readDefaultAppStrings, readOtherAppStrings } from './app/metadata/locale_directory/app_strings.ts';
import { DESCRIPTION_FILE, readDescription } from './app/metadata/locale_directory/description.ts';

/** What an app says in one locale directory, with the default locale directory's where this one has none. */
export interface LocaleDirectory {
	/** The app's title and each agent's name: this directory's, or the default locale directory's. */
	readonly displayStrings: DisplayStrings;
	/** The app's own words: this directory's, or the default locale directory's, or an empty object when the app has none. */
	readonly appStrings: AppStrings;
	/** The rules, in Markdown. */
	readonly description: string;
}

/** What the app says in each locale directory, and the pictures their descriptions show. */
export interface LocaleDirectories {
	/** By the directory's name, the default locale directory first. Which locales each is for is the manifest's `localeDirectories`. */
	readonly directories: ReadonlyMap<string, LocaleDirectory>;
	/** The file of each picture some description shows (`metadata/images/lake.png`). */
	readonly picturesShown: ReadonlySet<string>;
}

/** The patterns of the files of a locale directory, each with the directory's name. */
const LOCALE_DIRECTORY_FILES = [DISPLAY_STRINGS_FILE, APP_STRINGS_FILE, DESCRIPTION_FILE];

/** The name of every locale directory the app has a file in, in the order they sort. */
const directoriesPresentIn = (files: AppFiles): ReadonlyArray<string> =>
	[...new Set([...files.keys()].flatMap((file) => LOCALE_DIRECTORY_FILES.flatMap((place) => place.exec(file)?.[1] ?? [])))].sort();

/** Fails at the first directory the manifest names that the app does not have, and then at the first the app has that the manifest does not name. */
const checkDirectoriesNamed = ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.Effect<void, InvalidApp> => {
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

/** What the default locale directory says, and the pictures its description shows. */
const readDefaultLocaleDirectory = Effect.fnUntraced(function* ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }) {
	const displayStrings = yield* readDefaultDisplayStrings({ files, manifest });
	const appStrings = yield* readDefaultAppStrings({ files, manifest });
	const description = yield* readDescription({ files, directory: manifest.defaultLocaleDirectory });
	return { displayStrings, appStrings, description };
});

/** What the app says in `directory`, which is not the default, with the default locale directory's where it has none, and the pictures its description shows. */
const readOtherLocaleDirectory = Effect.fnUntraced(function* ({
	files,
	manifest,
	directory,
	defaultDirectory,
}: {
	readonly files: AppFiles;
	readonly manifest: Manifest;
	readonly directory: string;
	readonly defaultDirectory: { readonly displayStrings: DisplayStrings; readonly appStrings: AppStrings | undefined };
}) {
	const displayStrings = yield* readOtherDisplayStrings({ files, manifest, directory, defaultStrings: defaultDirectory.displayStrings });
	const appStrings = yield* readOtherAppStrings({ files, directory, defaultAppStrings: defaultDirectory.appStrings });
	const description = yield* readDescription({ files, directory });
	const read: LocaleDirectory = { displayStrings, appStrings, description: description.text };
	return { directory, read, pictures: description.pictures };
});

/**
 * What the app says in each locale directory, the default first, and
 * the pictures their descriptions show. Fails when the folders of
 * `metadata/` are not those the manifest names, or at the first file of a
 * locale directory that its validator refuses.
 */
export const readLocaleDirectories = Effect.fnUntraced(function* ({ files, manifest }: { readonly files: AppFiles; readonly manifest: Manifest }): Effect.fn.Return<LocaleDirectories, InvalidApp> {
	yield* checkDirectoriesNamed({ files, manifest });
	const defaultDirectory = yield* readDefaultLocaleDirectory({ files, manifest });
	const defaultRead: LocaleDirectory = { displayStrings: defaultDirectory.displayStrings, appStrings: defaultDirectory.appStrings ?? {}, description: defaultDirectory.description.text };
	const others = yield* Effect.forEach(localeDirectoryNamesOf(manifest).slice(1), (directory) => readOtherLocaleDirectory({ files, manifest, directory, defaultDirectory }));
	return {
		directories: new Map([[manifest.defaultLocaleDirectory, defaultRead], ...others.map(({ directory, read }) => [directory, read] as const)]),
		picturesShown: new Set([...defaultDirectory.description.pictures, ...others.flatMap(({ pictures }) => pictures)]),
	};
});
