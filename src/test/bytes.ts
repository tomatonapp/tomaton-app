/** The bytes of the files of an app that a test makes. */

export const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

export const jsonBytesOf = (value: unknown): Uint8Array => bytesOf(JSON.stringify(value));

/** The bytes of a PNG as far as its header goes, with `padding` bytes after it, to make a file of any size. */
export const pngOf = ({ width, height, padding = 0 }: { readonly width: number; readonly height: number; readonly padding?: number }): Uint8Array => {
	const bytes = new Uint8Array(33 + padding);
	bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
	const header = new DataView(bytes.buffer);
	header.setUint32(16, width);
	header.setUint32(20, height);
	bytes.set([8, 6, 0, 0, 0], 24);
	return bytes;
};
