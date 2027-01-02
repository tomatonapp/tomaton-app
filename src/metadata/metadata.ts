/** `metadata/`: which files it has, and the check of each. */
import { Effect } from 'effect';
import type { AppFiles } from '../app/app_files.ts';
import type { InvalidApp } from '../app/failure.ts';
import { checkFolder } from '../app/layout.ts';
import type { Manifest } from '../manifest/manifest.ts';
import type { ConfigFieldsOfApp } from '../schema/shared/config/read_config_fields.ts';
import { AGENT_ICON_FILE, checkAgentIcons } from './agent_icons/agent_icon.ts';
import { APP_ICON_FILE, checkAppIcon } from './app_icon.ts';
import { checkPictures, PICTURE_FILE } from './images/picture.ts';
import { picturesShownIn } from './locale_directory/description.ts';
import { checkLocaleDirectories, LOCALE_DIRECTORY_FILES } from './locale_directories.ts';

const PLACES: ReadonlyArray<RegExp> = [/^metadata\/app-icon\.png$/, PICTURE_FILE, AGENT_ICON_FILE, ...LOCALE_DIRECTORY_FILES];
const WHAT_METADATA_HOLDS =
	'app-icon.png, images/<name>.png (a name of a-z, 0-9 and -), agent-icons/<n>.png, and the locale directories the manifest names (lowercase letters, digits and -), each holding display-strings.json, app-strings.json and description.md';

/** Refuses an app with something wrong in its `metadata/`. `configFields` are those its display strings name. */
export const checkMetadata = Effect.fn(function* ({ files, manifest, configFields }: {
	readonly files: AppFiles;
	readonly manifest: Manifest;
	readonly configFields: ConfigFieldsOfApp;
}): Effect.fn.Return<void, InvalidApp> {
	yield* checkFolder({ files, folder: 'metadata/', places: PLACES, required: APP_ICON_FILE, holds: WHAT_METADATA_HOLDS });
	yield* checkLocaleDirectories({ files, manifest, configFields });
	yield* checkPictures({ files, shown: picturesShownIn(files) });
	yield* checkAppIcon(files);
	yield* checkAgentIcons({ files, agentCount: manifest.agentCount });
});
