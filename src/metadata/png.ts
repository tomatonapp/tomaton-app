/**
 * A PNG, as far as its header, which says its width and height. It is the one
 * format an app's pictures and icons are taken in, and no SVG, which is a
 * document that can hold script.
 *
 * What follows the header is not decoded, so a file that passes need not be a
 * picture: whoever serves one says `Content-Type: image/png` itself.
 */
import { Effect } from 'effect';
import { checkFileSize, type FileOfApp, requireBytes } from '../app/app_files.ts';
import { type InvalidApp, invalidFile } from '../app/failure.ts';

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

export const pixelsInWords = ({ width, height }: PictureSize): string => `${width} by ${height} pixels`;

/** Gives the width and height the header of the PNG in `bytes` says, and refuses what does not start as a PNG does or has a side of no pixels. */
export const readPngSize = ({ file, bytes }: { readonly file: string; readonly bytes: Uint8Array }): Effect.Effect<PictureSize, InvalidApp> => {
	if (bytes.byteLength < HEADER_BYTES || !hasBytesAt({ bytes, offset: 0, expected: PNG_SIGNATURE }) || !hasBytesAt({ bytes, offset: 12, expected: HEADER_CHUNK_TYPE })) {
		return invalidFile({ file, message: 'is not a PNG: it does not start with the signature and header every PNG starts with' });
	}
	const header = new DataView(bytes.buffer, bytes.byteOffset, HEADER_BYTES);
	const size: PictureSize = { width: header.getUint32(16), height: header.getUint32(20) };
	return size.width === 0 || size.height === 0 ? invalidFile({ file, message: `is a PNG of ${pixelsInWords(size)}, which has no picture` }) : Effect.succeed(size);
};

/** Refuses a `file` that is no square PNG small enough, as every icon is. `whatItIs` names it in the message, such as `the app's icon`. */
export const checkSquarePngFile = Effect.fn(function* ({ files, file, maxBytes, maxSide, whatItIs }: FileOfApp & {
	readonly maxBytes: number;
	readonly maxSide: number;
	readonly whatItIs: string;
}): Effect.fn.Return<void, InvalidApp> {
	yield* checkFileSize({ files, file, maxBytes });
	const size = yield* readPngSize({ file, bytes: yield* requireBytes({ files, file }) });
	if (size.width !== size.height || size.width > maxSide) {
		return yield* invalidFile({ file, message: `is ${pixelsInWords(size)}, and ${whatItIs} is square, at most ${maxSide} a side` });
	}
});
