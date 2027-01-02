# How the packages fit together

A tomaton is an automaton that several actors act on: given an action, it changes its state by its rules and gives each actor their info. An actor is a person or an agent, and an agent is an automaton too: given info, it gives an action. A tomaton app is a tomaton with its agents, its frontend, its words and its pictures.

## The packages

Each package is a repository of its own, named as the package. A path that starts with a package's name (`session-service/src/sync/session/`) is in that package's repository.

| Package | Repository | Holds |
|---|---|---|
| `@tomatonapp/tomaton` | [`tomaton`](https://github.com/tomatonapp/tomaton/blob/main/README.md) | the tomaton alone: its definition, the check of one, and `proceed` and `extract`, which run one |
| `@tomatonapp/tomaton-app` | [`tomaton-app`](../README.md) | what an app holds, its checks and its build, its frame, and the guide to [writing an app](writing-an-app.md) |
| `@tomatonapp/session-service` | [`session-service`](https://github.com/tomatonapp/session-service/blob/main/README.md) | a session kept in a SQLite database and proceeded one call at a time |
| `@tomatonapp/session-controller` | [`session-controller`](https://github.com/tomatonapp/session-controller/blob/main/README.md) | the site's side of a room, in the browser |
| `@tomatonapp/devkit` | [`devkit`](https://github.com/tomatonapp/devkit/blob/main/README.md) | an app served and run on this computer |

The site, which serves apps to everyone, is built on the same packages. Its code is not among them.

## What depends on what

- `tomaton/` depends on nothing of ours, and knows of no actor, session or app.
- `tomaton-app/` depends on `tomaton/`, and `session-service/` on both.
- `session-controller/` depends on nothing of ours: it declares the shapes it reads of a session and an app, and the devkit's tests check that theirs fit.
- `devkit/` depends on `tomaton-app/`, `session-service/` and `session-controller/`, and its source imports nothing of `tomaton/` itself.
- The site depends on `tomaton-app/`, `session-service/` and `session-controller/`.
- **A package names another by its repository** (`"@tomatonapp/tomaton": "github:tomatonapp/tomaton"`), so that whoever installs one has npm fetch the others, and so does `npm install` in a clone of the devkit, where an app is made.
- **Each package is built when it is installed**, since Node runs no `.ts` file of a copy in `node_modules`: `prepare` runs the build, so npm builds a package it installs from git (each package's `README.md`). Each entry of `exports` names the built files, and the sources under the condition `tomatonapp-sources`.
- **Developed together, the packages are linked and read from their sources**, as workspaces of one repository or by `npm link`. A link is a folder outside `node_modules`, so Node runs its `.ts` sources as they are, since imports end in `.ts`. Each tool is told the condition, so that nothing reads a build and an edit of a package's sources takes effect with none:
  - Node, by `--conditions=tomatonapp-sources`, in `NODE_OPTIONS` or as `node-options` of an `.npmrc`, which holds for every `npm run`, `npm test` and `npx` started there; a bare `node` started by hand is not told;
  - TypeScript, by `customConditions` in each `tsconfig.json` that reaches a package, an app's included;
  - Vitest, by `ssr.resolve.conditions` in each `vitest.config.ts`, which adds the condition where Node reads the packages from their sources and not otherwise;
  - Vite, by `resolve.conditions`: the devkit's, which serves its pages from their sources and builds them, sets it when Node reads the session controller from its sources;
  - esbuild, which bundles an app's frontend, by the conditions Node was started with.
- **A package's build does not wait for the builds of the packages it imports**: it reads them through their links (`preserveSymlinks`), from their sources, so linked packages may all be built at once.
- **An installed copy has no sources**, only what its build wrote: TypeScript, told the condition, takes its built files when the sources are not there, and Node, esbuild, Vite's build and Vitest, which would not, are never told it where the packages are installed, the devkit's Vite and each package's Vitest included, since they follow Node. So a clone of one package alone, with the others installed from their repositories, needs no condition and no `.npmrc`.
- **Each package's test of its entries checks that every `@tomatonapp/…` entry it imports is read from its sources where that package is linked**, since a tool that was not told the condition would read a `dist/` silently, out of date or missing; and from its build where it is installed. A package is linked where its folder in `node_modules` is a link.
- **The main entries of `tomaton/`, `tomaton-app/` and `session-service/` import nothing of Node's own**, so a Worker may import them. What needs Node is in one folder of each (`tomaton/src/cli/`, `tomaton-app/src/cli/`, `session-service/src/node/`).

## A session, from the tomaton to the frame

Each layer knows only what it needs, and hands the rest to the one above it.

1. **The tomaton** ([`tomaton/`](https://github.com/tomatonapp/tomaton/blob/main/README.md)) goes from one context to the next by its rules (`proceed`), and gives what is read out of one (`extract`). It keeps nothing between two calls, and has no clock and no storage.
2. **The app** ([`tomaton-app/`](../README.md)) says what a tomaton must have for a session: the input its rules are given, the seven extractors that say who is active, what each actor knows and is shown, what may be revealed once the session is over, whether the session is over and its result, and the functions that draw, whose random state the caller keeps.
3. **The session service** ([`session-service/`](https://github.com/tomatonapp/session-service/blob/main/README.md)) proceeds a session scene by scene: it gathers the actions of a scene, performs it once every active actor has sent theirs, asks an agent for its action, and writes the record. It keeps all of it in SQLite tables, each call in one transaction.
4. **The keeper**: the devkit, or a room on the site. It knows who each actor is (a person or an agent, and their name), asks each agent when the scene waits for it, performs a scene once it is ready, and holds a call to its time where it has one.
5. **The session controller** ([`session-controller/`](https://github.com/tomatonapp/session-controller/blob/main/README.md)), in the browser, follows a room over its socket, sends a person's action as a request, and plays the views in the frame.
6. **The frame** ([`frame.md`](frame.md)) is the app's own frontend, which draws each view and asks a person for the action.

## What holds across them

- **An app is validated once, before any session of it**: the site validates one when it is uploaded, and the devkit when it reads one. The session service takes a definition as it is given.
- **A config is validated when it is chosen**, by the keeper, against the `Config` of the app's `init.json` or the agent's. The session service takes it as it is given, hands it to that `init.json`, which runs once, and keeps nothing of it: what it made of it is in the context.
- **Who takes part and when each actor is asked are the keeper's.** The session service knows an actor by its index; which actors have an agent is the keeper's to know.
- **A time limit wraps a call from outside.** Neither the app, the tomaton nor the session service knows of a time; the keeper holds a call to its time and rolls it back once the time has passed ([`devkit/README.md`](https://github.com/tomatonapp/devkit/blob/main/README.md), "A session in a database"). How many states a call may go through and how large a context may be are the session service's limits.
- **What stays on the server**: a session's context, its whole record, and the seeds while the session goes on, since a seed that leaks gives away every draw still to come. An actor is shown their own views only, and the audience's may be shown to anyone. The revealed views, with everything in them, stay there until the session is over, and may then be shown to anyone it is shown to.
- **What an actor knows comes from its info, and a view is only for the animation.** An agent reads its info, and its own config before its first question, and nothing else, and a person's UX offers actions from the info, never from the view.
- **The same app, configs, seeds and actions always give the same session**, and one stored and resumed between every action gives the same record as one proceeded straight through. The tests of the session service and of the devkit check it.

## Tests that cross packages

- **`@tomatonapp/tomaton-app/test`** (`tomaton-app/src/test/test_app.ts`) gives the tests of the others small whole apps, which they import by name and never by a path: Pick Up, most of all, in which one actor is active at a time. The session service's, the devkit's and the site's tests run them.
- **One test holds packages to each other**: `devkit/src/test/messages_agree.test.ts`, which compiles the session controller's file of messages, found by its entry `@tomatonapp/session-controller/messages`, with an app's generated frontend types, to check that the two say the same, and that the session service's `LiveSession` fits the session controller's.
