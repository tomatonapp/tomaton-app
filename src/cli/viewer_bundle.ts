/**
 * An app's viewer, the code of its frontend, bundled into one script and its
 * styles, which an app holds as `frontend/script.js` and
 * `frontend/styles.css`.
 *
 * A viewer may use JSX (React's automatic runtime) and anything installed in
 * `node_modules`, which is bundled into the script in its production build,
 * with the app's pictures and sounds, which it imports: a `.svg` or a `.wav`
 * as a data: URL, or a file's text when imported `with { type: 'text' }`.
 * A package is bundled from the files Node itself would import, by the
 * conditions Node was started with.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Data, Effect } from 'effect';
import { build, type BuildResult, type Message } from 'esbuild';

/** The app's folder has no viewer: `viewerFile` is the first of the names it may have. */
export class NoViewer extends Data.TaggedError('NoViewer')<{ readonly viewerFile: string }> {}

/** The viewer `viewerFile` does not build: `errors` are esbuild's, each a line with its place. */
export class ViewerDoesNotBuild extends Data.TaggedError('ViewerDoesNotBuild')<{ readonly viewerFile: string; readonly errors: ReadonlyArray<string> }> {}

/** A viewer, by the app's folder and the file it starts from. */
export type Viewer = { readonly appFolder: string; readonly viewerFile: string };

/** A viewer bundled: its script, and its styles, empty when it imports none. */
export type ViewerBundle = { readonly script: string; readonly styles: string };

/** The names a viewer's entry may have in `<app folder>/fe/view`, the first found being the one used. */
const VIEWER_ENTRIES = ['main.tsx', 'main.ts'];

/** The viewer of the app in `appFolder`: `fe/view/main.tsx` or `fe/view/main.ts`. Fails when it has neither. */
export const requireViewerOf = (appFolder: string): Effect.Effect<Viewer, NoViewer> =>
	Effect.suspend(() => {
		const viewerFiles = VIEWER_ENTRIES.map((entry) => join(appFolder, 'fe', 'view', entry));
		const viewerFile = viewerFiles.find((file) => existsSync(file));
		return viewerFile === undefined ? Effect.fail(new NoViewer({ viewerFile: viewerFiles[0] ?? '' })) : Effect.succeed({ appFolder, viewerFile });
	});

/** A `--conditions` (or `-C`) given to Node, with its condition, in its command line or in `NODE_OPTIONS`. */
const CONDITION_OPTION = /(?:^|\s)(?:--conditions|-C)(?:=|\s+)(\S+)/g;

/**
 * The conditions Node was started with, from `execArgv` (`process.execArgv`)
 * and `nodeOptions` (`NODE_OPTIONS`), which no API of Node's gives: those a
 * package's `exports` are read with beside Node's own.
 */
export const nodeConditionsOf = ({ execArgv, nodeOptions }: { readonly execArgv: ReadonlyArray<string>; readonly nodeOptions: string | undefined }): ReadonlyArray<string> =>
	[...`${nodeOptions ?? ''} ${execArgv.join(' ')}`.matchAll(CONDITION_OPTION)].flatMap((found) => (found[1] === undefined ? [] : [found[1]]));

/** A message of esbuild as a line, with its place, from the app's folder, when it has one. */
const lineOfMessage = ({ location, text }: Message): string => (location === null ? text : `${location.file}:${location.line}:${location.column}: ${text}`);

/** What esbuild failed with, as lines. */
const toErrorLines = (error: unknown): ReadonlyArray<string> => {
	const messages: unknown = typeof error === 'object' && error !== null && 'errors' in error ? error.errors : undefined;
	return Array.isArray(messages) ? messages.map(lineOfMessage) : [String(error)];
};

/** The script and the styles among what esbuild wrote in memory. */
const bundleOf = (result: BuildResult): ViewerBundle => {
	const files = result.outputFiles ?? [];
	return {
		script: files.find((file) => file.path.endsWith('.js'))?.text ?? '',
		styles: files.find((file) => file.path.endsWith('.css'))?.text ?? '',
	};
};

/** The viewer bundled, in memory. Fails, with esbuild's errors, when it does not build. */
export const bundleViewer = ({ appFolder, viewerFile }: Viewer): Effect.Effect<ViewerBundle, ViewerDoesNotBuild> =>
	Effect.tryPromise({
		try: () =>
			build({
				entryPoints: [viewerFile],
				absWorkingDir: appFolder,
				bundle: true,
				write: false,
				outdir: 'out',
				format: 'esm',
				platform: 'browser',
				target: 'es2022',
				// A package's `exports` read with Node's conditions, and with `module`, which esbuild adds only when given none.
				conditions: [...nodeConditionsOf({ execArgv: process.execArgv, nodeOptions: process.env.NODE_OPTIONS }), 'module'],
				// JSX as React's automatic runtime, and the libraries in their production builds: a page has no `process`.
				jsx: 'automatic',
				define: { 'process.env.NODE_ENV': '"production"' },
				// Minified, which takes the script from about 1.75 MB to 0.9 MB, but keeping the names of functions and classes (about 50 KB
				// more), so that an error's stack in the browser's console still says which function it came from. No source map: the map of
				// React, Motion and Effect would make the page several times larger.
				minify: true,
				keepNames: true,
				// Pictures and sounds are embedded in the page, which may load nothing. An import `with { type: 'text' }` gives a file's text instead.
				loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.gif': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl', '.wav': 'dataurl' },
				logLevel: 'silent',
			}),
		catch: (error) => new ViewerDoesNotBuild({ viewerFile, errors: toErrorLines(error) }),
	}).pipe(Effect.map(bundleOf));
