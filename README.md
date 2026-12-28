# `@tomatonapp/tomaton-app`: the tomaton app

What a tomaton app holds (a tomaton with its agents, its frontend, its words and its pictures), the checks an app passes, and the programs that build an app and check it.
It is where an app's author starts: [`docs/writing-an-app.md`](docs/writing-an-app.md) is the guide to writing one.

```sh
npm install github:tomatonapp/tomaton-app
```

Changes from outside are not taken. A security problem is reported as [`SECURITY.md`](https://github.com/tomatonapp/tomaton-app/blob/main/SECURITY.md) says.

`@tomatonapp/tomaton-app` says what an app holds and checks it. The site checks an app that is submitted, and the command that makes one checks it before writing it, with this same code. It is apart from `tomaton-v1/`, which is purely the tomaton: an app is mostly what the tomaton knows nothing of (a built frontend, pictures, Markdown, locales). It depends on `@tomatonapp/tomaton-v1`, which checks the tomaton and each agent; nothing in `tomaton-v1/` imports it.

Whoever writes an app starts with [`docs/writing-an-app.md`](docs/writing-an-app.md): what a tomaton is, what an app adds to it, and the commands that check, build and run one. The frame an app's frontend runs in is in [`docs/frame.md`](docs/frame.md).

## An app

```
manifest.json                      schemaVersion, agentCount, localeDirectories, defaultLocaleDirectory
schema/tomaton.json                the tomaton
schema/agents/<n>.json             each agent, by its number from 0
metadata/app-icon.png              the app's icon, required
metadata/agent-icons/<n>.png       an icon for every agent, required
metadata/images/<name>.png         the pictures of the description
metadata/<locale directory>/
  display-strings.json             the app's title and each agent's name; required in the default
  app-strings.json                 the app's own words
  description.md                   required in every locale directory
frontend/script.js
frontend/styles.css
```

- The manifest maps each **locale** the app has (a language and a region, never a language alone, such as `en-US`) to the **locale directory** that holds its words. Several locales may share one directory. `defaultLocaleDirectory` is what a person whose locale is not in the map is shown. Which directory a person is shown is the site's to work out.
- The word is **locale**, never language.
- **An app has at least one agent**: `agentCount` is 1 or more, so that one person can take part with an agent in every other place, and an app with none is refused.
- **Agent 0 is recommended to be the app's default agent**: one that sends an action the rules allow whenever it is asked, on time, and never fails, since the site may later have it send for a person who has timed out. That is its whole job: it need not be clever. Nothing checks it but an app's own tests.

## Where things are

| Place | Holds |
|---|---|
| `src/index.ts` | the entry, and `readApp`; it lists every file in reading order |
| `src/limits.ts` | `APP_LIMITS`, every limit, by area |
| `src/app/` | one validator for each type of file, at the same path as the file in an app |
| `src/layout.ts`, `src/locale_directories.ts` | what is checked of the app as a whole |
| `src/common/` | what the validators share: the failure, reading a file, a PNG's header |
| `src/frame/frame_page.ts` | the frame's page and its content security policy, made together |
| `src/frame/file_pass.ts` | the file pass, which opens an app's frontend and pictures on the site: made and checked with a key and a time given, and saying whether the frame's sound is blocked |
| `src/frame/frontend_types.ts` | the generator of an app's frontend types |
| `src/spec/`, `spec/` | the JSON Schema files of the manifest and the display strings |
| `src/cli/` | the commands, and what they share: reading a directory into `AppFiles`, finding an app's folder, bundling its viewer with esbuild, and building an app |

Six entries: `@tomatonapp/tomaton-app`; `@tomatonapp/tomaton-app/directory`, which reads a directory; `@tomatonapp/tomaton-app/app-folder`, which finds an app's folder, and `@tomatonapp/tomaton-app/build`, which builds an app, for the devkit's command that runs one; `@tomatonapp/tomaton-app/frame-page`, the frame's page alone, which imports Effect and nothing of the package, for the sandbox's Worker; and `@tomatonapp/tomaton-app/file-pass`, the file pass alone, which imports Effect and nothing of the package, for both Workers. The file pass is in no other entry. A seventh, `@tomatonapp/tomaton-app/test`, is for the tests of other packages: the small valid app the tests share.

## What holds here

- **It is given an app as data, never a directory**: `AppFiles`, a map from each file's path in the app to its bytes. A Worker has no file system and is sent an app's files as a form, and the command line reads a directory, so both use the same code. The main entry imports nothing of Node's own; `src/cli/` is the one folder that imports from `node:`. Tests check both.
- **One validator for each type of file, laid out as an app's files are**, so that which file checks which is plain. `src/app/schema/agents/agent.ts` checks `schema/agents/<n>.json`, and so on.
- **Every limit is in [`src/limits.ts`](https://github.com/tomatonapp/tomaton-app/blob/main/src/limits.ts)** and is changed there and nowhere else. Each validator reads its own area of `APP_LIMITS`.
- **`readApp(files)` is to an app what `readTomaton` is to a tomaton.** It runs the validators in order, what costs least first, and stops at the first error. It gives a `ValidApp`, or fails with `InvalidApp { file, reasons }`: the one file found wrong, by its path, and why.
- **The forms of the manifest and the display strings are Effect schemas**, and the files in `spec/` are written from them: they are never edited by hand. A test fails when they are out of date.
- **The frame's page holds no data and one script**: the page's own code, which takes WebRTC away, and the ways of making a sound too when it is asked for with its sound blocked, then the app's script, with the app's styles, in one HTML document. It is made with its policy (`framePageAndCspOf`), which allows that script alone, by its SHA-256, since WebRTC reaches any address and the browsers honour no policy that refuses it: no code runs before the page's own ([`docs/frame.md`](docs/frame.md)).
- **An app is built where it is kept**: the commands that build and type-check one take its folder, or its name under `tomaton-apps/` or `example-apps/` of the folder they run in (which `npm run` makes the folder of its `package.json`), as in a clone of [the devkit](https://github.com/tomatonapp/devkit/blob/main/README.md). A name is looked for in both, and one that two apps have, in one folder or across the two, is refused. A build puts the app together in memory and checks it with `readApp` before it writes anything, so what is checked is what is written.
- **An app's frontend types are generated**, as `type` declarations and nothing that runs: the app's `View`, `Info`, `TomatonAction` and `Strings`, and the five messages with those filled in. An app keeps the file at `fe/messages.ts`, and its test says when it is out of date. The site's end of the messages is written apart, in the session controller, and the devkit's tests check that the two say the same.

## Building and installing

- **The package is built to JavaScript and type declarations**, in `dist/`, which git ignores: `npm run build` (`tsc -p tsconfig.build.json`, which rewrites the `.ts` of each relative import to `.js`). `prepare` runs it, so npm builds the package when it installs it from git, and a clone is built by `npm install`. Node runs no `.ts` file inside `node_modules`, so an installed package runs what was built.
- What is built is `src/` without its tests, but for `test/test_app.ts`, the entry `test`. An installed package holds `dist/`, `spec/` and the guides: this README and `docs/` (`files`). So every relative link of a guide leads to a file that is there in `node_modules` too, which `test/markdown_links.test.ts` holds; a file an installed package does not hold, a source file or the security policy, is linked by its address on GitHub.
- **Each entry of `exports` names the built files, and the sources under the condition `tomatonapp-sources`**, which a linked copy (a workspace, or `npm link`) is resolved with, so it runs from its sources with no build between an edit and its effect ([`tomaton-v1`'s `docs/architecture.md`](https://github.com/tomatonapp/tomaton-v1/blob/main/docs/architecture.md) says how each tool is told). A tool that is not told it reads `dist/`, which is out of date or missing; `src/test/index.test.ts` checks that `@tomatonapp/tomaton-v1` is read from its sources where it is linked, and from its build where it is installed.
- **It names `@tomatonapp/tomaton-v1` by its repository** (`github:tomatonapp/tomaton-v1`), which npm fetches and builds when it installs this package. TypeScript is a dependency, not a devDependency, since `tomaton-app-typecheck` runs it.
- **Its programs** (`bin`), each of which prints its own name in its usage line:

  | Program | As a command of the devkit | Does |
  |---|---|---|
  | `tomaton-app-validate <dir>...` | `npm run tomaton-app:validate -- <dir>...` | checks a directory as an app |
  | `tomaton-app-spec` | | writes the package's `spec/` |
  | `tomaton-app-types <dir> <out file>` | `npm run tomaton-app:types -- <dir> <out file>` | writes an app's frontend types |
  | `tomaton-app-build <app name or folder> [--out <dir>]` | `npm run tomaton-apps:build -- ...` | builds an app from its folder and writes it to its `dist/` |
  | `tomaton-app-typecheck [<app name or folder>...]` | `npm run tomaton-apps:typecheck -- ...` | type-checks the apps given, or every folder under `tomaton-apps/` and `example-apps/` that has a `tsconfig.json`, each with its own |

  Installed, they run the built `src/cli/`, as the commands of the table do in a clone of the devkit, where an app is made; in a clone of this package, `npm run validate`, `npm run spec` and `npm run types` run the first three from their sources; and in the repository the packages are developed in, the root's commands of the same names run them from their sources, `npm run tomaton-app:spec` among them.

## Commands and tests

- In a clone, `npm install` installs `@tomatonapp/tomaton-v1` from its repository and builds this package, and `npm run lint`, `npm run typecheck` and `npm test` are its three checks ([`tomaton-v1`'s `CONVENTIONS.md`](https://github.com/tomatonapp/tomaton-v1/blob/main/CONVENTIONS.md)), which `.github/workflows/check.yml` runs on every push.
- The programs are in the table above. `tomaton-app-types` reads only the manifest, the tomaton and the default app strings, so an app's own folder will do before its frontend is built. `tomaton-app-build` is `src/cli/build.ts`, and `tomaton-app-typecheck` is `src/cli/typecheck.ts`.
- `npm run build` builds the package.
- The conventions of [`tomaton-v1`'s `CONVENTIONS.md`](https://github.com/tomatonapp/tomaton-v1/blob/main/CONVENTIONS.md) hold here. Every source file has a test file in a `test` folder beside it, on a small app made in memory from Pick Up, the small tomaton of `tomaton-v1/`'s tests, and its agent (`src/test/test_app.ts`). The tests of other packages take that app from `@tomatonapp/tomaton-app/test`.
