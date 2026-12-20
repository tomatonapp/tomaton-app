/**
 * A PNG, as far as its header: its signature and the width and height the
 * header says. PNG is the one format an app's pictures, the app's icon
 * and the agents' icons are taken in, and no SVG, which is a document that can
 * hold script.
 *
 * Only the header is read. The width and height are what stop a small file
 * that unfolds to a huge picture; what follows the header is not decoded
 * here. Whoever serves a picture says `Content-Type: image/png` itself, so
 * a file that passed and is not a picture is still never run.
 */
import { Effect } from 'effect';
import { type InvalidApp, invalidFile } from './failure.ts';
import { checkFileSize, type AppFiles, requireBytes } from './app_files.ts';

/** The eight bytes every PNG file starts with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The type of the chunk that comes right after the signature and says the width and height: `IHDR`, as bytes. */
const HEADER_CHUNK_TYPE = [0x49, 0x48, 0x44, 0x52];

/** How many bytes a PNG takes up to the end of the height in its header: the signature, the header chunk's length and type, the width and the height. */
const HEADER_BYTES = 24;

/** The width and height of a picture, in pixels. */
export interface PictureSize {
	readonly width: number;
	readonly height: number;
}

const hasBytesAt = ({ bytes, offset, expected }: { readonly bytes: Uint8Array; readonly offset: number; readonly expected: ReadonlyArray<number> }): boolean =>
	expected.every((byte, index) => bytes[offset + index] === byte);

/** A picture's size in words: `640 by 480 pixels`. */
export const pixelsInWords = ({ width, height }: PictureSize): string => `${width} by ${height} pixels`;

/** The width and height the header of the PNG in `bytes` says. Fails when it does not start as a PNG does, or says a side of no pixels. */
export const readPngSize = ({ file, bytes }: { readonly file: string; readonly bytes: Uint8Array }): Effect.Effect<PictureSize, InvalidApp> => {
	if (bytes.byteLength < HEADER_BYTES || !hasBytesAt({ bytes, offset: 0, expected: PNG_SIGNATURE }) || !hasBytesAt({ bytes, offset: 12, expected: HEADER_CHUNK_TYPE })) {
		return invalidFile({ file, message: 'is not a PNG: it does not start with the signature and header every PNG starts with' });
	}
	const header = new DataView(bytes.buffer, bytes.byteOffset, HEADER_BYTES);
	const size: PictureSize = { width: header.getUint32(16), height: header.getUint32(20) };
	return size.width === 0 || size.height === 0 ? invalidFile({ file, message: `is a PNG of ${pixelsInWords(size)}, which has no picture` }) : Effect.succeed(size);
};

/**
 * Fails unless `file` is a square PNG of at most `maxBytes`, at most
 * `maxSide` pixels a side: what an icon is. `whatItIs` names it in the
 * message (`the app's icon`, `an agent's icon`).
 */
export const checkSquarePngFile = Effect.fnUntraced(function* ({
	files,
	file,
	maxBytes,
	maxSide,
	whatItIs,
}: {
	readonly files: AppFiles;
	readonly file: string;
	readonly maxBytes: number;
	readonly maxSide: number;
	readonly whatItIs: string;
}) {
	yield* checkFileSize({ files, file, maxBytes });
	const size = yield* readPngSize({ file, bytes: yield* requireBytes({ files, file }) });
	if (size.width !== size.height || size.width > maxSide) {
		return yield* invalidFile({ file, message: `is ${pixelsInWords(size)}, and ${whatItIs} is square, at most ${maxSide} a side` });
	}
});
