/**
 * `metadata/<directory>/description.md`: what explains the tomaton to people,
 * in Markdown. Every locale directory has its own.
 *
 * It may show pictures of `metadata/images/`, and no address of another site,
 * which could change after the app was checked and would tell that site who is
 * reading.
 */
import { Effect } from 'effect';
import { type AppFiles, checkFileSize, type FileOfApp, filesMatching, readText } from '../../app/app_files.ts';
import { type InvalidApp, invalidAt } from '../../app/failure.ts';
import { APP_LIMITS } from '../../app/limits.ts';
import { localeDirectoryFilePattern } from '../../manifest/manifest.ts';
import { PICTURE_FILE } from '../images/picture.ts';

/** Where the description of a locale directory is, with the directory's name. */
export const DESCRIPTION_FILE = localeDirectoryFilePattern('description.md');

export const descriptionFileOf = (directory: string): string => `metadata/${directory}/description.md`;

/** A line that shows a picture: `![what it shows](where it is)`, and nothing else. */
const PICTURE_LINE = /^!\[([^\]]*)\]\(([^)]*)\)$/;

/** A picture that a line of a description shows. */
interface PictureShown {
	/** Its path in the app, such as `metadata/images/lake.png`. */
	readonly picture: string;
	/** As the description names it, such as `images/lake.png`. */
	readonly name: string;
	/** What stands for it for someone who cannot see it. */
	readonly words: string;
}

/** The picture that `line` shows, and `undefined` for a line that is not one picture of `metadata/images/` and nothing else. */
const pictureShownOn = (line: string): PictureShown | undefined => {
	const found = PICTURE_LINE.exec(line.trim());
	const [, words = '', name = ''] = found ?? [];
	const picture = `metadata/${name}`;
	return found !== null && PICTURE_FILE.test(picture) ? { picture, name, words } : undefined;
};

const linesOf = (text: string): ReadonlyArray<string> => text.split(/\r?\n/);

const HOW_A_PICTURE_IS_SHOWN = 'a picture is shown on a line of its own as ![what it shows](images/<name>.png), a PNG of metadata/images/';

/** Where line `index` of a description is, counted from 1 as an editor counts. */
const lineAt = (index: number): string => `line ${index + 1}`;

/** Refuses a line of `file` that shows anything but one picture that the app has, with words for it. */
const checkPictureLine = ({ files, file, line, index }: FileOfApp & { readonly line: string; readonly index: number }): Effect.Effect<void, InvalidApp> => {
	const path = lineAt(index);
	const shown = pictureShownOn(line);
	if (shown === undefined) {
		return invalidAt({ file, path, message: `shows something as a description may not: ${HOW_A_PICTURE_IS_SHOWN}, and nothing else is named` });
	}
	const { picture, name, words } = shown;
	if (words.trim() === '') {
		return invalidAt({ file, path, message: `shows ${name} with no words for someone who cannot see it: ${HOW_A_PICTURE_IS_SHOWN}` });
	}
	return files.has(picture) ? Effect.void : invalidAt({ file, path, message: `shows ${name}, which the app does not have (${picture})` });
};

/** Refuses a description of the locale directory `directory` that is missing, is too large, or shows anything but pictures of the app. */
export const checkDescription = Effect.fn(function* ({ files, directory }: { readonly files: AppFiles; readonly directory: string }): Effect.fn.Return<void, InvalidApp> {
	const file = descriptionFileOf(directory);
	yield* checkFileSize({ files, file, maxBytes: APP_LIMITS.description.maxBytes });
	const text = yield* readText({ files, file });
	const lines = linesOf(text).flatMap((line, index) => (line.includes('![') ? [{ line, index }] : []));
	yield* Effect.forEach(lines, ({ line, index }) => checkPictureLine({ files, file, line, index }), { discard: true });
});

/** The file of each picture that some description of the app shows, such as `metadata/images/lake.png`. A line that shows something else is passed over, since `checkDescription` refuses it. */
export const picturesShownIn = (files: AppFiles): ReadonlySet<string> => {
	const texts = filesMatching({ files, place: DESCRIPTION_FILE }).map((file) => new TextDecoder().decode(files.get(file)));
	return new Set(texts.flatMap(linesOf).flatMap((line) => pictureShownOn(line)?.picture ?? []));
};
