/**
 * The validator of `manifest.json`, at the top of an app: what the site
 * must know of an app and is not words. It checks the file against its
 * form, `Manifest`, and that the default locale directory is the directory
 * of a locale of the map; the rest of the app is checked against what
 * it says: the agents of `schema/` against `agentCount`, and the folders of
 * `metadata/` against `localeDirectories`.
 */
import { Effect, Schema } from 'effect';
import { invalidAt } from '../common/failure.ts';
import { type AppFiles, readJsonFile } from '../common/app_files.ts';
import { APP_LIMITS } from '../limits.ts';

export const MANIFEST_FILE = 'manifest.json';

/** The version of the app's own form, as `schemaVersion` of `tomaton.json` is the format's. Raise it when a change makes apps that were valid invalid. */
export const APP_SCHEMA_VERSION = 1;

/**
 * What a locale is: one of the site's, written as the site writes it, a
 * language in two lowercase letters, `-`, and a region in two capitals
 * (`en-US`, `ja-JP`, `zh-TW`). The site asks an app for one of its own
 * locales and nothing else, never a language alone, so a key of any other
 * form would never be asked for. The `u` flag lets the spec carry it as a
 * pattern.
 */
export const LOCALE_PATTERN = /^[a-z]{2}-[A-Z]{2}$/u;

/** The folders of `metadata/` that are not a locale directory. */
const OTHER_METADATA_FOLDERS = ['images', 'agent-icons'];

/** What the name of a locale directory may be: lowercase letters, digits and `-`, and not the name of another folder of `metadata/`. */
export const LOCALE_DIRECTORY_PATTERN = new RegExp(`^(?!(?:${OTHER_METADATA_FOLDERS.join('|')})$)[a-z0-9-]+$`, 'u');

/** Where the file named `fileName` of a locale directory is, with the directory's name: `metadata/<directory>/<fileName>`. */
export const localeDirectoryFilePattern = (fileName: string): RegExp =>
	new RegExp(`^metadata/(?!(?:${OTHER_METADATA_FOLDERS.join('|')})/)([a-z0-9-]+)/${fileName.replaceAll('.', '\\.')}$`);

export const Locale = Schema.String.check(
	Schema.isPattern(LOCALE_PATTERN, { message: 'must be a locale: a language in two lowercase letters, -, and a region in two capitals, such as en-US' }),
);

export const LocaleDirectoryName = Schema.String.check(
	Schema.isPattern(LOCALE_DIRECTORY_PATTERN, { message: 'must be the name of a locale directory: lowercase letters, digits and -, and not images or agent-icons' }),
);

/** The form of `manifest.json`. `spec/manifest.schema.json` is generated from it. */
export const Manifest = Schema.Struct({
	schemaVersion: Schema.Literal(APP_SCHEMA_VERSION).annotateKey({
		description: `The version of the app's form the app is written in. It must be ${APP_SCHEMA_VERSION}, the only version there is. It is not the version of the app itself, nor the version of the tomaton format, which \`schema/tomaton.json\` says.`,
	}),
	agentCount: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1, { message: 'must be 1 or more: an app has at least one agent, so that one person can take part with an agent in every other place' })).annotateKey({
		description:
			"How many agents the app has, at least one, so that one person can take part with an agent in every other place. Each is `schema/agents/<n>.json`, by its number from 0, so an app with three has `0.json`, `1.json` and `2.json` and no other, and the display strings name as many. Said here, a missing file is an app that is refused, not an app with fewer agents. Agent 0 is recommended to be the app's default agent: one that sends an action the rules allow whenever it is asked, and never fails, however strong or weak its choices are, since the site may later have it send for a person who has timed out. Nothing checks it.",
	}),
	localeDirectories: Schema.Record(Schema.String, LocaleDirectoryName)
		.check(Schema.isPropertyNames(Locale), Schema.isMinProperties(1), Schema.isMaxProperties(APP_LIMITS.manifest.maxLocales))
		.annotateKey({
			description:
				"Each locale the app has, mapped to the directory that holds its words, `metadata/<directory>/`: `{ \"en-US\": \"en\", \"en-GB\": \"en\", \"ja-JP\": \"ja\" }`. A locale is one of the site's, a language and a region (`en-US`), never a language alone, and the site looks it up exactly. Several locales may share one directory. Every directory named here is in `metadata/`, and `metadata/` has no other, but `images/` and `agent-icons/`.",
		}),
	defaultLocaleDirectory: LocaleDirectoryName.annotateKey({
		description:
			"The directory a person is shown when their locale is not in `localeDirectories`. It is the directory of at least one locale there, which a JSON Schema of this file cannot check, and its display strings are required.",
	}),
}).annotate({
	title: 'Tomaton app manifest',
	description:
		"`manifest.json`, at the top of the tomaton app, beside its three folders: `schema/` (the tomaton and its agents), `metadata/` (a directory for each locale the app has words for, the pictures of the description and the agents' icons) and `frontend/` (the viewer and the UX, built). It says what the site must know of the app and is not words.",
});

export type Manifest = typeof Manifest.Type;

/** The locales the manifest maps to `directory`, in the order they sort. */
export const localesOf = ({ manifest, directory }: { readonly manifest: Manifest; readonly directory: string }): ReadonlyArray<string> =>
	Object.entries(manifest.localeDirectories)
		.filter(([, mapped]) => mapped === directory)
		.map(([locale]) => locale)
		.sort();

/** Every locale directory the manifest names, the default first and the others in the order they sort. */
export const localeDirectoryNamesOf = (manifest: Manifest): ReadonlyArray<string> => {
	const others = new Set(Object.values(manifest.localeDirectories));
	others.delete(manifest.defaultLocaleDirectory);
	return [manifest.defaultLocaleDirectory, ...[...others].sort()];
};

/** Fails unless the default locale directory is the directory of at least one locale of the map. */
const checkDefaultLocaleDirectory = (manifest: Manifest) =>
	localesOf({ manifest, directory: manifest.defaultLocaleDirectory }).length > 0
		? Effect.void
		: invalidAt({
				file: MANIFEST_FILE,
				path: 'defaultLocaleDirectory',
				message: 'is the directory of no locale in localeDirectories: the default locale directory holds the words of a locale the manifest names',
			});

/** The app's manifest. Fails when it is missing, is not JSON, does not have the form of a manifest, or names a default locale directory no locale has. */
export const readManifest = Effect.fnUntraced(function* (files: AppFiles) {
	const manifest = yield* readJsonFile({ files, file: MANIFEST_FILE, schema: Manifest });
	yield* checkDefaultLocaleDirectory(manifest);
	return manifest;
});
