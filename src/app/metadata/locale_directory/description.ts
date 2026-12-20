/**
 * The validator of `metadata/<directory>/description.md`: the rules,
 * simply, in Markdown, which the site shows in the words of the person's
 * locale. Every locale directory has its own, the default's too.
 *
 * It may show pictures, and nothing else may be named: a picture is a PNG
 * of `metadata/images/`, the same folder for every locale, named by its
 * file on a line of its own, with words for someone who cannot see it:
 *
 *   ![The lake, with three boats](images/lake.png)
 *
 * No address of another site, which could change after the app was
 * reviewed and would tell that site who is reading.
 */
import { Effect } from 'effect';
import { type InvalidApp, invalidAt } from '../../../common/failure.ts';
import { checkFileSize, type AppFiles, readText } from '../../../common/app_files.ts';
import { localeDirectoryFilePattern } from '../../manifest.ts';
import { PICTURE_FILE } from '../images/picture.ts';
import { APP_LIMITS } from '../../../limits.ts';

/** Where the description of a locale directory is, with the directory's name. */
export const DESCRIPTION_FILE = localeDirectoryFilePattern('description.md');

export const descriptionFileOf = (directory: string): string => `metadata/${directory}/description.md`;

/** A line that shows a picture: `![what it shows](where it is)`, and nothing else. */
const PICTURE_LINE = /^!\[([^\]]*)\]\(([^)]*)\)$/;


/** What a description is told about how to show a picture. */
const HOW_A_PICTURE_IS_SHOWN = 'a picture is shown on a line of its own as ![what it shows](images/<name>.png), a PNG of metadata/images/';

/** A description as it was read: its text, and the file of each picture it shows. */
export interface Description {
	readonly text: string;
	/** The file of each picture it shows, by its path in the app (`metadata/images/lake.png`), in the order it shows them. */
	readonly pictures: ReadonlyArray<string>;
}

/** Where line `index` of a description is, counted from 1 as an editor counts. */
const lineAt = (index: number): string => `line ${index + 1}`;

/** The file a line of `file` shows, by its path in the app. Fails unless the line shows one picture as a description may, from a file the app has. */
const readPictureLine = ({ files, file, line, index }: { readonly files: AppFiles; readonly file: string; readonly line: string; readonly index: number }): Effect.Effect<string, InvalidApp> => {
	const path = lineAt(index);
	const found = PICTURE_LINE.exec(line.trim());
	const [, words = '', name = ''] = found ?? [];
	const picture = `metadata/${name}`;
	if (found === null || !PICTURE_FILE.test(picture)) {
		return invalidAt({ file, path, message: `shows something as a description may not: ${HOW_A_PICTURE_IS_SHOWN}, and nothing else is named` });
	}
	if (words.trim() === '') {
		return invalidAt({ file, path, message: `shows ${name} with no words for someone who cannot see it: ${HOW_A_PICTURE_IS_SHOWN}` });
	}
	return files.has(picture) ? Effect.succeed(picture) : invalidAt({ file, path, message: `shows ${name}, which the app does not have (${picture})` });
};

/** The description of the locale directory `directory`. Fails when it is missing, too large, not text in UTF-8, or shows something other than a picture of the app as a description may. */
export const readDescription = Effect.fnUntraced(function* ({ files, directory }: { readonly files: AppFiles; readonly directory: string }) {
	const file = descriptionFileOf(directory);
	yield* checkFileSize({ files, file, maxBytes: APP_LIMITS.description.maxBytes });
	const text = yield* readText({ files, file });
	const lines = text.split(/\r?\n/).flatMap((line, index) => (line.includes('![') ? [{ line, index }] : []));
	const pictures = yield* Effect.forEach(lines, ({ line, index }) => readPictureLine({ files, file, line, index }));
	const description: Description = { text, pictures };
	return description;
});
