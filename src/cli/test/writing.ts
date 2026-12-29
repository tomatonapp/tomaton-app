/** Apps written into folders of this computer, for the tests that read them. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Writes `files`, each by its path in `directory`, which is made when it is not there. */
export const writeDirectory = ({ directory, files }: { readonly directory: string; readonly files: ReadonlyMap<string, Uint8Array> }): void => {
	mkdirSync(directory, { recursive: true });
	for (const [path, bytes] of files) {
		mkdirSync(dirname(join(directory, path)), { recursive: true });
		writeFileSync(join(directory, path), bytes);
	}
};
