/**
 * The file pass: what opens one app's files to whoever the site showed the
 * app, its frontend at the sandbox and the pictures of its description at
 * the site. The site makes one when it shows an app's page or a room's, and
 * puts it in the addresses it gives there; both Workers check it before they
 * read a file, so a browser, which sends no header of ours for a frame or an
 * `<img>`, is let in by the address alone.
 *
 * A pass is one segment of a path, `<end time>.<signature>`: the time it ends,
 * in milliseconds since 1970, and an HMAC-SHA256 signature of that time and
 * the app id, in base64url, made with the key both Workers hold. A pass for a
 * frame whose sound is blocked is `<end time>.sound-blocked.<signature>`, and
 * its signature covers that too, so that the frame's code, which knows its own
 * address, cannot take the word out and load itself again with its sound. Its
 * functions are handed the key and the time, and read neither a binding nor
 * the clock.
 */
import { Data, Effect, Result } from 'effect';
import * as Base64Url from 'effect/encoding/Base64Url';

/** One day, in milliseconds. */
const DAY = 24 * 60 * 60 * 1000;

/** What a pass's end time and its signature are written apart by: neither a digit nor a character of base64url. */
const SEPARATOR = '.';

/** What a pass for a frame whose sound is blocked says between its end time and its signature, and signs after the app id. */
const SOUND_BLOCKED = 'sound-blocked';

/** The key of the file pass was not given, or is empty: no pass is made or taken without one. */
export class FilePassKeyMissing extends Data.TaggedError('FilePassKeyMissing') {}

/** What a pass says, once its signature is checked: the time it ends, and whether it is for a frame whose sound is blocked. */
export type CheckedFilePass = { readonly endTime: number; readonly isSoundBlocked: boolean };

/** A pass read back: what it says, and its signature. */
type ReadPass = CheckedFilePass & { readonly signature: Uint8Array<ArrayBuffer> };

/** When a pass made at `now` ends: the end of the next day, in UTC, so that every pass of an app made on one day is the same, and a pass lasts a day at least. */
const endTimeOf = (now: number): number => (Math.floor(now / DAY) + 2) * DAY;

/** `key` as Web Crypto's key of HMAC-SHA256; fails when it is undefined or empty. */
const requireHmacKey = (key: string | undefined): Effect.Effect<CryptoKey, FilePassKeyMissing> =>
	key === undefined || key === ''
		? Effect.fail(new FilePassKeyMissing())
		: Effect.promise(() => crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']));

/**
 * What the pass of the app `appId` that ends at `endTime` signs: the end time
 * and the app id, a line each, and a third line for a frame whose sound is
 * blocked (`isSoundBlocked`); the end time is digits alone, so the first line
 * break ends it, and an app id is a UUID, so the second ends it.
 */
const signedBytesOf = ({ appId, endTime, isSoundBlocked }: { readonly appId: string; readonly endTime: number; readonly isSoundBlocked: boolean }): Uint8Array<ArrayBuffer> =>
	new TextEncoder().encode(isSoundBlocked ? `${endTime}\n${appId}\n${SOUND_BLOCKED}` : `${endTime}\n${appId}`);

/** A pass as the maker writes it. */
const writtenPassOf = ({ endTime, isSoundBlocked, signature }: ReadPass): string =>
	[String(endTime), ...(isSoundBlocked ? [SOUND_BLOCKED] : []), Base64Url.encode(signature)].join(SEPARATOR);

/** The written end time, signature and kind of `pass`: two parts for a pass with sound, three, the middle `SOUND_BLOCKED`, for one with its sound blocked; undefined for any other. */
const writtenPartsOf = (pass: string): { readonly writtenEndTime: string; readonly writtenSignature: string; readonly isSoundBlocked: boolean } | undefined => {
	const parts = pass.split(SEPARATOR);
	const [writtenEndTime = '', middle = '', last = ''] = parts;
	if (parts.length === 2) {
		return { writtenEndTime, writtenSignature: middle, isSoundBlocked: false };
	}
	return parts.length === 3 && middle === SOUND_BLOCKED ? { writtenEndTime, writtenSignature: last, isSoundBlocked: true } : undefined;
};

/** What `pass` says and its signature; undefined when it is not written as the maker writes one, a time written another way included. */
const readPass = (pass: string): ReadPass | undefined => {
	const written = writtenPartsOf(pass);
	if (written === undefined) {
		return undefined;
	}
	const endTime = Number(written.writtenEndTime);
	const signature = Result.getOrUndefined(Base64Url.decode(written.writtenSignature));
	if (!Number.isSafeInteger(endTime) || signature === undefined) {
		return undefined;
	}
	const read = { endTime, isSoundBlocked: written.isSoundBlocked, signature: new Uint8Array(signature) };
	return writtenPassOf(read) === pass ? read : undefined;
};

/** The file pass of the app `appId`, made at `now` with `key`, for a frame whose sound is blocked when `isSoundBlocked`; fails when there is no key. */
export const makeFilePass = Effect.fnUntraced(function* ({
	key,
	appId,
	now,
	isSoundBlocked = false,
}: {
	readonly key: string | undefined;
	readonly appId: string;
	readonly now: number;
	readonly isSoundBlocked?: boolean;
}) {
	const hmacKey = yield* requireHmacKey(key);
	const endTime = endTimeOf(now);
	const signature = yield* Effect.promise(() => crypto.subtle.sign('HMAC', hmacKey, signedBytesOf({ appId, endTime, isSoundBlocked })));
	return writtenPassOf({ endTime, isSoundBlocked, signature: new Uint8Array(signature) });
});

/**
 * What `pass` says, when it is a file pass of the app `appId` made with `key`
 * that has not ended at `now`: when it ends, and whether it is for a frame
 * whose sound is blocked; undefined for any other, another app's included.
 * Web Crypto compares the signature in constant time. Fails when there is no
 * key.
 */
export const readFilePass = Effect.fnUntraced(function* ({
	key,
	appId,
	pass,
	now,
}: {
	readonly key: string | undefined;
	readonly appId: string;
	readonly pass: string;
	readonly now: number;
}): Effect.fn.Return<CheckedFilePass | undefined, FilePassKeyMissing> {
	const hmacKey = yield* requireHmacKey(key);
	const read = readPass(pass);
	if (read === undefined || read.endTime <= now) {
		return undefined;
	}
	const isSigned = yield* Effect.promise(() => crypto.subtle.verify('HMAC', hmacKey, read.signature, signedBytesOf({ appId, endTime: read.endTime, isSoundBlocked: read.isSoundBlocked })));
	return isSigned ? { endTime: read.endTime, isSoundBlocked: read.isSoundBlocked } : undefined;
});

/** The time `pass` ends, when it is a file pass of the app `appId`, of either kind, made with `key`, that has not ended at `now` (`readFilePass`); undefined for any other. Fails when there is no key. */
export const readFilePassEndTime = Effect.fnUntraced(function* ({
	key,
	appId,
	pass,
	now,
}: {
	readonly key: string | undefined;
	readonly appId: string;
	readonly pass: string;
	readonly now: number;
}): Effect.fn.Return<number | undefined, FilePassKeyMissing> {
	const checked = yield* readFilePass({ key, appId, pass, now });
	return checked?.endTime;
});
