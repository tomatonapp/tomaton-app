/** `manifest.json`, at the top of an app: what must be known of the app and is not words. */
import { Effect, Schema, Struct } from 'effect';
import { type AppFiles, readForm, readJson } from '../app/app_files.ts';
import { type InvalidApp, invalidAt } from '../app/failure.ts';
import { APP_LIMITS } from '../app/limits.ts';

export const MANIFEST_FILE = 'manifest.json';

/** The version of the form of an app. */
const APP_SCHEMA_VERSION = 3;

/** A locale: a language in two lowercase letters, `-`, and a region in two capitals, such as `en-US`. An app is never asked for a language alone. */
const LOCALE_PATTERN = /^[a-z]{2}-[A-Z]{2}$/u;

/** The folders of `metadata/` that are not a locale directory. */
const OTHER_METADATA_FOLDERS = ['images', 'agent-icons'];

/** What the name of a locale directory may be: lowercase letters, digits and `-`, and not the name of another folder of `metadata/`. */
const LOCALE_DIRECTORY_PATTERN = new RegExp(`^(?!(?:${OTHER_METADATA_FOLDERS.join('|')})$)[a-z0-9-]+$`, 'u');

/** Where the file named `fileName` of a locale directory is, with the directory's name: `metadata/<directory>/<fileName>`. */
export const localeDirectoryFilePattern = (fileName: string): RegExp =>
	new RegExp(`^metadata/(?!(?:${OTHER_METADATA_FOLDERS.join('|')})/)([a-z0-9-]+)/${fileName.replaceAll('.', '\\.')}$`);

const Locale = Schema.String.check(
	Schema.isPattern(LOCALE_PATTERN, { message: 'must be a locale: a language in two lowercase letters, -, and a region in two capitals, such as en-US' }),
);

const LocaleDirectoryName = Schema.String.check(
	Schema.isPattern(LOCALE_DIRECTORY_PATTERN, { message: 'must be the name of a locale directory: lowercase letters, digits and -, and not images or agent-icons' }),
);

/** A whole number from 1 to `maximum`. */
const countUpTo = (maximum: number) => Schema.Int.check(Schema.isBetween({ minimum: 1, maximum }, { message: `must be a whole number from 1 to ${maximum}` }));

const AgentCount = countUpTo(APP_LIMITS.manifest.maxAgents);

const { minSessionSeconds, maxSessionSeconds } = APP_LIMITS.manifest;

const SessionSeconds = Schema.Int.check(
	Schema.isBetween({ minimum: minSessionSeconds, maximum: maxSessionSeconds }, { message: `must be a whole number of seconds from ${minSessionSeconds} to ${maxSessionSeconds}` }),
);

/** What `type` says in the manifest of an app of any type. */
const TYPE_IN_WORDS = 'How a session of the app goes, which says what the files of `schema/` hold.';

/** How many actors a session may have, each number from 1 to `maximum`. */
const makeActors = (maximum: number) => {
	const ActorCount = countUpTo(maximum);
	return Schema.Struct({ min: ActorCount, max: ActorCount }).annotateKey({
		description: 'How many actors a session of the app may have, from `min` to `max`, which may be the same. `min` must not be greater than `max`, which a JSON Schema of this file cannot check.',
	});
};

const schemaVersion = Schema.Literal(APP_SCHEMA_VERSION).annotateKey({
	description: `The version of the app's form the app is written in, which must be ${APP_SCHEMA_VERSION}. It is not the version of the app itself.`,
});

/** The keys that say the same in an app of any type. */
const keysOfEveryType = {
	agentCount: AgentCount.annotateKey({
		description:
			'How many agents the app has. Each has its folder `schema/agents/<n>/`, its icon and its name, by its number from 0, with none left out and no other. So an app with a file left out is refused, and is not an app with fewer agents.',
	}),
	localeDirectories: Schema.Record(Schema.String, LocaleDirectoryName)
		.check(Schema.isPropertyNames(Locale), Schema.isMinProperties(1), Schema.isMaxProperties(APP_LIMITS.manifest.maxLocales))
		.annotateKey({
			description:
				"Each locale the app has, mapped to the directory that holds its words, `metadata/<directory>/`: `{ \"en-US\": \"en\", \"en-GB\": \"en\", \"ja-JP\": \"ja\" }`. A locale is a language and a region (`en-US`), never a language alone, and is looked up exactly. Several locales may share one directory. Every directory named here is in `metadata/`, and `metadata/` has no other, but `images/` and `agent-icons/`.",
		}),
	defaultLocaleDirectory: LocaleDirectoryName.annotateKey({
		description:
			"The directory a person is shown when their locale is not in `localeDirectories`. It is the directory of at least one locale there, which a JSON Schema of this file cannot check, and its display strings are required.",
	}),
};

const SyncManifest = Schema.Struct({
	schemaVersion,
	type: Schema.Literal('sync').annotateKey({ description: `${TYPE_IN_WORDS} \`sync\` goes scene by scene: the active actors send their actions, and the scene is performed once they all have.` }),
	actors: makeActors(APP_LIMITS.manifest.maxActors),
	...keysOfEveryType,
}).annotate({ title: 'Manifest of a sync app' });

const AsyncManifest = Schema.Struct({
	schemaVersion,
	type: Schema.Literal('async').annotateKey({ description: `${TYPE_IN_WORDS} \`async\` goes tick by tick: every 30 ms the rules are run once, with the actions sent since the tick before, also when there are none, and everyone is shown their view.` }),
	actors: makeActors(APP_LIMITS.manifest.maxAsyncActors),
	sessionSeconds: Schema.Struct({ min: SessionSeconds, max: SessionSeconds }).annotateKey({
		description: 'The shortest and the longest a session of the app may last, in seconds, from `min` to `max`, which may be the same. Whoever opens a session chooses its length between the two. `min` must not be greater than `max`, which a JSON Schema of this file cannot check.',
	}),
	...keysOfEveryType,
}).annotate({ title: 'Manifest of an async app' });

/** The form of the manifest of each type of app. */
const FORMS = { sync: SyncManifest, async: AsyncManifest };

/** The form of `manifest.json`, which its spec is made of: that of either type. */
export const Manifest = Schema.Union([SyncManifest, AsyncManifest]).annotate({
	title: 'Tomaton app manifest',
	description:
		"`manifest.json`, at the top of the tomaton app, beside its three folders: `schema/` (the tomatons and the agents), `metadata/` (a directory for each locale the app has words for, the pictures of the description, and the icons) and `frontend/` (the script and the styles, built). It says what must be known of the app and is not words.",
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

/** Refuses the range at `path` whose least is greater than its most. */
const checkRange = ({ path, range: { min, max } }: { readonly path: string; readonly range: { readonly min: number; readonly max: number } }): Effect.Effect<void, InvalidApp> =>
	min <= max ? Effect.void : invalidAt({ file: MANIFEST_FILE, path, message: '"min" must not be greater than "max"' });

/** Refuses how long a session of an async app may last when the shortest is longer than the longest. A sync app says nothing of it. */
const checkSessionSeconds = (manifest: Manifest): Effect.Effect<void, InvalidApp> =>
	manifest.type === 'async' ? checkRange({ path: 'sessionSeconds', range: manifest.sessionSeconds }) : Effect.void;

/** Refuses a default locale directory that is the directory of no locale of the map. */
const checkDefaultLocaleDirectory = (manifest: Manifest): Effect.Effect<void, InvalidApp> =>
	localesOf({ manifest, directory: manifest.defaultLocaleDirectory }).length > 0
		? Effect.void
		: invalidAt({
				file: MANIFEST_FILE,
				path: 'defaultLocaleDirectory',
				message: 'is the directory of no locale in localeDirectories: the default locale directory holds the words of a locale the manifest names',
			});

const hasSchemaVersion = Schema.is(Schema.Struct({ schemaVersion: Schema.Number }));

/** Refuses the JSON of a manifest of another version of the form. It is told apart from the form's own mistakes, which would hide it among those that only follow from it. */
const checkSchemaVersion = (given: unknown): Effect.Effect<void, InvalidApp> =>
	hasSchemaVersion(given) && given.schemaVersion !== APP_SCHEMA_VERSION
		? invalidAt({ file: MANIFEST_FILE, path: 'schemaVersion', message: `must be ${APP_SCHEMA_VERSION}: this app is written for another version of the format, and has to be converted` })
		: Effect.void;

const hasType = Schema.is(Schema.Struct({ type: Schema.Literals(Struct.keys(FORMS)) }));

/** Gives the form of the manifest `given`, by its type alone, so that its mistakes are told against the form that was meant. Refuses a type there is not, and then tells nothing else, since the type says which keys there are. */
const requireFormOfType = (given: unknown): Effect.Effect<Schema.Codec<Manifest, unknown>, InvalidApp> =>
	hasType(given) ? Effect.succeed(FORMS[given.type]) : invalidAt({ file: MANIFEST_FILE, path: 'type', message: 'must be "sync" or "async"' });

/** Gives the manifest of an app, and refuses one that is missing or not valid. */
export const readManifest = Effect.fn(function* (files: AppFiles): Effect.fn.Return<Manifest, InvalidApp> {
	const given = yield* readJson({ files, file: MANIFEST_FILE });
	yield* checkSchemaVersion(given);
	const form = yield* requireFormOfType(given);
	const manifest = yield* readForm({ file: MANIFEST_FILE, form, given });
	yield* checkRange({ path: 'actors', range: manifest.actors });
	yield* checkSessionSeconds(manifest);
	yield* checkDefaultLocaleDirectory(manifest);
	return manifest;
});
