/** An app's folder found from what a command was given, on folders this test writes in a folder of its own; and a path as a command prints it. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { APPS_FOLDERS, messageOfAppFolderFailure, NoAppCalled, NoSuchFolder, requireAppFolder, SeveralAppsCalled, shownPath } from '../app_folder.ts';

const folder = mkdtempSync(join(tmpdir(), 'tomaton-app-folder-'));
afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

/** The two folders apps are found in by name: one's own, and the examples'. */
const appsFolders = [join(folder, 'apps'), join(folder, 'examples')];

/** Makes a folder at `path` under `folder`, an app's when `isApp` (it has a `schema/tomaton.json`), and gives its path. */
const makeFolder = ({ path, isApp }: { readonly path: string; readonly isApp: boolean }): string => {
	const made = join(folder, path);
	mkdirSync(join(made, 'schema'), { recursive: true });
	if (isApp) {
		writeFileSync(join(made, 'schema', 'tomaton.json'), '{}');
	}
	return made;
};

const alpha = makeFolder({ path: 'apps/2026/01/alpha', isApp: true });
makeFolder({ path: 'apps/2026/01/alpha/inside/beta', isApp: true });
const beta = makeFolder({ path: 'apps/2026/02/beta', isApp: true });
const twins = [makeFolder({ path: 'apps/2026/03/twin', isApp: true }), makeFolder({ path: 'apps/2026/04/twin', isApp: true })];
makeFolder({ path: 'apps/.hidden/gamma', isApp: true });
makeFolder({ path: 'apps/2026/05/delta', isApp: false });
const epsilon = makeFolder({ path: 'examples/epsilon', isApp: true });
const pair = [makeFolder({ path: 'apps/2026/06/pair', isApp: true }), makeFolder({ path: 'examples/pair', isApp: true })];
const here = makeFolder({ path: 'here', isApp: false });

/** The folder `given` names, typed in `here`, with the apps under `appsFolders`. */
const folderOf = (given: string): string => Effect.runSync(requireAppFolder({ given, startedIn: here, appsFolders }));

/** What finding the folder `given` names failed with. */
const failureOf = (given: string) => Effect.runSync(Effect.flip(requireAppFolder({ given, startedIn: here, appsFolders })));

describe('requireAppFolder', () => {
	it('gives the app of that name filed under the apps\' folders, at any depth, in either', () => {
		expect(folderOf('alpha')).toBe(alpha);
		expect(folderOf('epsilon')).toBe(epsilon);
	});

	it("searches no app's folder for more apps, so an app inside another is not found", () => {
		expect(folderOf('beta')).toBe(beta);
	});

	it('gives a folder there is, from where the command was typed or whole, whether or not it is an app', () => {
		makeFolder({ path: 'here/typed', isApp: false });
		expect(folderOf('typed')).toBe(join(here, 'typed'));
		expect(folderOf('../apps/2026/02/beta/')).toBe(beta);
		expect(folderOf(alpha)).toBe(alpha);
	});

	it('fails for a path with no folder there, a file among them', () => {
		expect(failureOf('nowhere/alpha')).toEqual(new NoSuchFolder({ folder: join(here, 'nowhere', 'alpha') }));
		expect(failureOf(join(alpha, 'schema', 'tomaton.json'))).toEqual(new NoSuchFolder({ folder: join(alpha, 'schema', 'tomaton.json') }));
	});

	it('fails for a name no app has: a folder with no schema/tomaton.json, and one under a hidden folder, are no apps', () => {
		expect(failureOf('delta')).toEqual(new NoAppCalled({ appName: 'delta' }));
		expect(failureOf('gamma')).toEqual(new NoAppCalled({ appName: 'gamma' }));
	});

	it('fails for any name when none of the apps\' folders is there, and looks in those that are', () => {
		const failure = Effect.runSync(Effect.flip(requireAppFolder({ given: 'alpha', startedIn: here, appsFolders: [join(folder, 'no-apps'), join(folder, 'no-examples')] })));
		expect(failure).toEqual(new NoAppCalled({ appName: 'alpha' }));
		expect(Effect.runSync(requireAppFolder({ given: 'epsilon', startedIn: here, appsFolders: [join(folder, 'no-apps'), join(folder, 'examples')] }))).toBe(epsilon);
	});

	it('fails for a name several apps have, with the folder of each', () => {
		const failure = failureOf('twin');
		expect(failure).toBeInstanceOf(SeveralAppsCalled);
		expect([...(failure as SeveralAppsCalled).folders].sort()).toEqual(twins);
	});

	it('fails for a name an app of each folder has, with the folder of each', () => {
		expect(failureOf('pair')).toEqual(new SeveralAppsCalled({ appName: 'pair', folders: pair }));
	});
});

describe('APPS_FOLDERS', () => {
	it('are tomaton-apps/ and example-apps/ of the folder the command runs in', () => {
		expect(APPS_FOLDERS).toEqual([join(process.cwd(), 'tomaton-apps'), join(process.cwd(), 'example-apps')]);
	});
});

describe('shownPath', () => {
	it('gives a path from the folder the command runs in, and . for that folder', () => {
		expect(shownPath(join(process.cwd(), 'src', 'cli'))).toBe(join('src', 'cli'));
		expect(shownPath(process.cwd())).toBe('.');
	});

	it('gives a path outside that folder whole', () => {
		expect(shownPath(alpha)).toBe(alpha);
	});
});

describe('messageOfAppFolderFailure', () => {
	it('says which folder is not there, or which name no app has', () => {
		expect(messageOfAppFolderFailure(new NoSuchFolder({ folder: join(folder, 'nowhere') }))).toBe(`${join(folder, 'nowhere')}: there is no such folder`);
		expect(messageOfAppFolderFailure(new NoAppCalled({ appName: 'delta' }))).toBe('there is no app called "delta"');
	});

	it('lists the folder of each app of a name several have, each on a line of its own', () => {
		expect(messageOfAppFolderFailure(new SeveralAppsCalled({ appName: 'twin', folders: twins }))).toBe(`several apps are called "twin":\n  ${twins[0]}\n  ${twins[1]}`);
	});
});
