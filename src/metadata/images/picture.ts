/**
 * `metadata/images/<name>.png`: the pictures of the descriptions, in one folder
 * for every locale. A picture with words in it is another file for each
 * language, such as `stage-ja.png`.
 */
import { Effect } from 'effect';
import { type AppFiles, checkFileSize, type FileOfApp, filesMatching, requireBytes } from '../../app/app_files.ts';
import { type InvalidApp, invalidFile } from '../../app/failure.ts';
import { APP_LIMITS } from '../../app/limits.ts';
import { pixelsInWords, readPngSize } from '../png.ts';

/** Where a picture is, and what its name may be. */
export const PICTURE_FILE = /^metadata\/images\/[a-z0-9-]+\.png$/;

const checkPictureCount = (pictures: ReadonlyArray<string>): Effect.Effect<void, InvalidApp> =>
	pictures.length <= APP_LIMITS.pictures.maxCount ? Effect.void : invalidFile({ file: 'metadata/images/', message: `holds ${pictures.length} pictures, and may hold at most ${APP_LIMITS.pictures.maxCount}` });

/** Refuses a picture that is not in `shown`, the files the descriptions show. */
const checkPicturesShown = ({ pictures, shown }: { readonly pictures: ReadonlyArray<string>; readonly shown: ReadonlySet<string> }): Effect.Effect<void, InvalidApp> => {
	const unshown = pictures.find((file) => !shown.has(file));
	return unshown === undefined ? Effect.void : invalidFile({ file: unshown, message: 'is shown by no description: a picture is in the app only when a description shows it' });
};

const checkPicture = Effect.fn(function* ({ files, file }: FileOfApp): Effect.fn.Return<void, InvalidApp> {
	yield* checkFileSize({ files, file, maxBytes: APP_LIMITS.pictures.maxBytes });
	const size = yield* readPngSize({ file, bytes: yield* requireBytes({ files, file }) });
	if (size.width > APP_LIMITS.pictures.maxSide || size.height > APP_LIMITS.pictures.maxSide) {
		return yield* invalidFile({ file, message: `is ${pixelsInWords(size)}, and may be at most ${APP_LIMITS.pictures.maxSide} a side` });
	}
});

/** Refuses an app with too many pictures, one that is not in `shown`, or one that is no PNG small enough. That each picture shown is there is the description's to check. */
export const checkPictures = Effect.fn(function* ({ files, shown }: { readonly files: AppFiles; readonly shown: ReadonlySet<string> }): Effect.fn.Return<void, InvalidApp> {
	const pictures = filesMatching({ files, place: PICTURE_FILE });
	yield* checkPictureCount(pictures);
	yield* checkPicturesShown({ pictures, shown });
	yield* Effect.forEach(pictures, (file) => checkPicture({ files, file }), { discard: true });
});
