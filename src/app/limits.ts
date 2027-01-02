/** Every limit an app is checked against, but those that the tomaton holds a definition to. */

const KB = 1024;
const MB = 1024 * KB;

export const APP_LIMITS = {
	/** The app as a whole. */
	wholeApp: {
		maxFiles: 256,
		/** The most its files may take together. */
		maxBytes: 10 * MB,
	},
	/** Any file that is read as JSON. */
	json: { maxBytes: 1 * MB },
	/** The definition of a tomaton: `main.json`, `init.json` and an agent's two. */
	definition: {
		/** How many lists and objects may be inside one another, the whole file among them. Code that goes through a type calls itself for each, and would overflow the stack. */
		maxDepth: 64,
	},
	/** What may be chosen for a session: the `Config` of each `init.json`. */
	config: {
		maxFields: 10,
		/** The most characters a field's name may have. */
		maxFieldNameLength: 100,
		/** The most values a field that is a choice may have. */
		maxValues: 20,
		/** The most characters each of those values may have. */
		maxValueLength: 100,
	},
	/** `manifest.json`. */
	manifest: {
		/** The most actors a session of a sync app may have. */
		maxActors: 100,
		/** The most actors a session of an async app may have, fewer since each is shown a view of their own at every tick. */
		maxAsyncActors: 10,
		/** The fewest seconds `sessionSeconds` of an async app may say. */
		minSessionSeconds: 10,
		/** The most seconds `sessionSeconds` of an async app may say. */
		maxSessionSeconds: 120,
		/** The most agents an app may have. */
		maxAgents: 10,
		/** The most locales `localeDirectories` may map. */
		maxLocales: 64,
	},
	/** `metadata/<directory>/display-strings.json`. */
	displayStrings: {
		/** The most characters the app's title may have, and each name of an agent, or of a field or a value of a config. */
		maxNameLength: 64,
	},
	/** `metadata/<directory>/app-strings.json`. */
	appStrings: {
		maxBytes: 64 * KB,
		/** How many lists and objects may be inside one another. */
		maxDepth: 64,
	},
	/** `metadata/<directory>/description.md`. */
	description: { maxBytes: 64 * KB },
	/** `metadata/images/<name>.png`. */
	pictures: {
		/** The most pictures an app may have, every locale directory's together. */
		maxCount: 12,
		maxBytes: 512 * KB,
		/** The most pixels a side, which stops a small file that unfolds to a huge picture. */
		maxSide: 2000,
	},
	/** `metadata/app-icon.png`. `maxSide` is in pixels. */
	appIcon: { maxBytes: 64 * KB, maxSide: 256 },
	/** `metadata/agent-icons/<n>.png`. `maxSide` is in pixels. */
	agentIcons: { maxBytes: 16 * KB, maxSide: 128 },
	/** `frontend/script.js`, with its art and sounds inside. */
	script: { maxBytes: 4 * MB },
} as const;
