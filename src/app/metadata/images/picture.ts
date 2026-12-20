/**
 * The validator of `metadata/images/<name>.png`: the pictures of the
 * description, the same folder for every language. A picture with words in
 * it is another file for each language (`stage-ja.png`).
 *
 * A picture is named with a-z, 0-9 and `-`, and is in the app only when
 * a description shows it. It is a PNG within `APP_LIMITS.pictures`: how
 * much it takes and how many pixels a side, and how many pictures there may
 * be.
 */
import { Effect } from 'effect';
import { type InvalidApp, invalidFile } from '../../../common/failure.ts';
import { checkFileSize, filesMatching, type AppFiles, requireBytes } from '../../../common/app_files.ts';
import { pixelsInWords, readPngSize } from '../../../common/png.ts';
import { APP_LIMITS } from '../../../limits.ts';

/** Where a picture is, and what its name may be. */
export const PICTURE_FILE = /^metadata\/images\/[a-z0-9-]+\.png$/;

const checkPictureCount = (pictures: ReadonlyArray<string>): Effect.Effect<void, InvalidApp> =>
	pictures.length <= APP_LIMITS.pictures.maxCount ? Effect.void : invalidFile({ file: 'metadata/images/', message: `holds ${pictures.length} pictures, and may hold at most ${APP_LIMITS.pictures.maxCount}` });

/** Fails at the first picture that is not in `shown`, the files the descriptions show. */
const checkPicturesShown = ({ pictures, shown }: { readonly pictures: ReadonlyArray<string>; readonly shown: ReadonlySet<string> }): Effect.Effect<void, InvalidApp> => {
	const unshown = pictures.find((file) => !shown.has(file));
	return unshown === undefined ? Effect.void : invalidFile({ file: unshown, message: 'is shown by no description: a picture is in the app only when a description shows it' });
};

/** Fails unless `file` is a PNG of at most `APP_LIMITS.pictures.maxBytes`, at most `APP_LIMITS.pictures.maxSide` pixels a side. */
const checkPicture = Effect.fnUntraced(function* ({ files, file }: { readonly files: AppFiles; readonly file: string }) {
	yield* checkFileSize({ files, file, maxBytes: APP_LIMITS.pictures.maxBytes });
	const size = yield* readPngSize({ file, bytes: yield* requireBytes({ files, file }) });
	if (size.width > APP_LIMITS.pictures.maxSide || size.height > APP_LIMITS.pictures.maxSide) {
		return yield* invalidFile({ file, message: `is ${pixelsInWords(size)}, and may be at most ${APP_LIMITS.pictures.maxSide} a side` });
	}
});

/**
 * Fails unless the app has few enough pictures, each in `shown` and each
 * a PNG small enough. That each picture a description shows is there is the
 * description's to check.
 */
export const checkPictures = Effect.fnUntraced(function* ({ files, shown }: { readonly files: AppFiles; readonly shown: ReadonlySet<string> }) {
	const pictures = filesMatching({ files, place: PICTURE_FILE });
	yield* checkPictureCount(pictures);
	yield* checkPicturesShown({ pictures, shown });
	yield* Effect.forEach(pictures, (file) => checkPicture({ files, file }), { discard: true });
});
