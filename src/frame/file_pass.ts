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
 * the app id, in base64url, made with the key both Workers hold. Its
 * functions are handed the key and the time, and read neither a binding nor
 * the clock.
 */
import { Data, Effect, Result } from 'effect';
import * as Base64Url from 'effect/encoding/Base64Url';

/** One day, in milliseconds. */
const DAY = 24 * 60 * 60 * 1000;

/** What a pass's end time and its signature are written apart by: neither a digit nor a character of base64url. */
const SEPARATOR = '.';

/** The key of the file pass was not given, or is empty: no pass is made or taken without one. */
export class FilePassKeyMissing extends Data.TaggedError('FilePassKeyMissing') {}

/** A pass read back: the time it ends, and its signature. */
type ReadPass = { readonly endTime: number; readonly signature: Uint8Array<ArrayBuffer> };

/** When a pass made at `now` ends: the end of the next day, in UTC, so that every pass of an app made on one day is the same, and a pass lasts a day at least. */
const endTimeOf = (now: number): number => (Math.floor(now / DAY) + 2) * DAY;

/** `key` as Web Crypto's key of HMAC-SHA256; fails when it is undefined or empty. */
const requireHmacKey = (key: string | undefined): Effect.Effect<CryptoKey, FilePassKeyMissing> =>
	key === undefined || key === ''
		? Effect.fail(new FilePassKeyMissing())
		: Effect.promise(() => crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']));

/** What the pass of the app `appId` that ends at `endTime` signs: the end time and the app id, a line each; the end time is digits alone, so the first line break ends it. */
const signedBytesOf = ({ appId, endTime }: { readonly appId: string; readonly endTime: number }): Uint8Array<ArrayBuffer> => new TextEncoder().encode(`${endTime}\n${appId}`);

/** A pass as the maker writes it. */
const writtenPassOf = ({ endTime, signature }: ReadPass): string => `${endTime}${SEPARATOR}${Base64Url.encode(signature)}`;

/** The end time and the signature of `pass`; undefined when it is not written as the maker writes one, a time written another way included. */
const readPass = (pass: string): ReadPass | undefined => {
	const [writtenEndTime = '', writtenSignature = ''] = pass.split(SEPARATOR);
	const endTime = Number(writtenEndTime);
	const signature = Result.getOrUndefined(Base64Url.decode(writtenSignature));
	if (!Number.isSafeInteger(endTime) || signature === undefined) {
		return undefined;
	}
	const read = { endTime, signature: new Uint8Array(signature) };
	return writtenPassOf(read) === pass ? read : undefined;
};

/** The file pass of the app `appId`, made at `now` with `key`; fails when there is no key. */
export const makeFilePass = Effect.fnUntraced(function* ({ key, appId, now }: { readonly key: string | undefined; readonly appId: string; readonly now: number }) {
	const hmacKey = yield* requireHmacKey(key);
	const endTime = endTimeOf(now);
	const signature = yield* Effect.promise(() => crypto.subtle.sign('HMAC', hmacKey, signedBytesOf({ appId, endTime })));
	return writtenPassOf({ endTime, signature: new Uint8Array(signature) });
});

/**
 * The time `pass` ends, when it is a file pass of the app `appId` made with
 * `key` that has not ended at `now`; undefined for any other, another app's
 * included. Web Crypto compares the signature in constant time. Fails when
 * there is no key.
 */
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
	const hmacKey = yield* requireHmacKey(key);
	const read = readPass(pass);
	if (read === undefined || read.endTime <= now) {
		return undefined;
	}
	const isSigned = yield* Effect.promise(() => crypto.subtle.verify('HMAC', hmacKey, read.signature, signedBytesOf({ appId, endTime: read.endTime })));
	return isSigned ? read.endTime : undefined;
});
