/**
 * Every limit an app is checked against, in one place, by area, in the
 * order of the app's own layout. Each validator reads its own area.
 *
 * The numbers are proposals, and none of them is decided yet. A limit
 * changed here changes what every app is checked against, so an app
 * that was valid may no longer be.
 *
 * The tomaton and each agent have the tomaton format's own limits, which `readTomaton`
 * and `readAgent` check and which are not repeated here.
 */

const KB = 1024;
const MB = 1024 * KB;

export const APP_LIMITS = {
	/** `manifest.json` (`app/manifest.ts`). */
	manifest: {
		/** The most locales `localeDirectories` may map. */
		maxLocales: 64,
	},
	/** The app as a whole (`layout.ts`). */
	wholeApp: {
		/** The most files it may have. */
		maxFiles: 256,
		/** The most its files may take together. */
		maxBytes: 10 * MB,
	},
	/** `metadata/<directory>/display-strings.json` (`app/metadata/locale_directory/display_strings.ts`). */
	displayStrings: {
		/** The most characters a name may have: the app's title, and each agent's name. As an app's and an agent's name in their JSON. */
		maxNameLength: 64,
	},
	/** `metadata/<directory>/app-strings.json` (`app/metadata/locale_directory/app_strings.ts`). */
	appStrings: {
		/** The most one locale directory's app strings may take. */
		maxBytes: 64 * KB,
		/** How deep they may go, as deep as a tomaton definition may be nested. */
		maxDepth: 64,
	},
	/** `metadata/<directory>/description.md` (`app/metadata/locale_directory/description.ts`). */
	description: {
		/** The most one locale directory's description may take. */
		maxBytes: 64 * KB,
	},
	/** `metadata/images/<name>.png` (`app/metadata/images/picture.ts`). */
	pictures: {
		/** The most pictures an app may have, every locale directory's together. */
		maxCount: 12,
		/** The most one picture may take. */
		maxBytes: 512 * KB,
		/** The most pixels a picture may have a side, which is what stops a small file that unfolds to a huge picture. */
		maxSide: 2000,
	},
	/** `metadata/app-icon.png` (`app/metadata/app_icon.ts`). */
	appIcon: {
		/** The most the app's icon may take. */
		maxBytes: 64 * KB,
		/** The most pixels the app's icon may have a side. It is square. */
		maxSide: 256,
	},
	/** `metadata/agent-icons/<n>.png` (`app/metadata/agent_icons/agent_icon.ts`). */
	agentIcons: {
		/** The most one icon may take. */
		maxBytes: 16 * KB,
		/** The most pixels an icon may have a side. It is square. */
		maxSide: 128,
	},
	/** `frontend/script.js` (`app/frontend/script.ts`). */
	script: {
		/** The most the script may take, with its art and sounds inside. */
		maxBytes: 4 * MB,
	},
} as const;
