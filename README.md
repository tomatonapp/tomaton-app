# Tomaton app

A tomaton is an automaton. A tomaton app is composed of tomatons: it takes actions from its actors, and scores each of them.

This package says what an app holds, checks one and builds one. The tomaton itself, its definition and its expressions are in [`tomaton/README.md`](https://github.com/tomatonapp/tomaton/blob/main/README.md). It is a package of its own, `@tomatonapp/tomaton`, which this one depends on.

**To write an app, begin with [`docs/writing-an-app.md`](docs/writing-an-app.md)**: how its folder is laid out, how to write its rules, its agents and its frontend, and the order of work. This file says what each file must hold.

An app is of one of two types, which its manifest says:

- **sync**: a session goes scene by scene. The active actors send their actions, and the scene is performed once they all have.
- **async**: a session goes tick by tick. Every 30 ms the rules are run once with the actions sent since the tick before, whoever sent one, and everyone is shown their view. It lasts from 10 to 120 seconds.

What this file says of the rules, the extractors, the views and the agents is of a sync app. ["An async app"](#an-async-app) says what differs in the other.

```sh
npm install github:tomatonapp/tomaton-app
```

Changes from outside are not taken. A security problem is reported as [`SECURITY.md`](https://github.com/tomatonapp/tomaton-app/blob/main/SECURITY.md) says.

## The entries

| Entry | It gives | It loads |
|---|---|---|
| `@tomatonapp/tomaton-app` | the checks of an app, the reading of a valid one, what makes its tomatons and their functions, the frame's page, and the types its frontend is written against | Effect and the tomaton |
| `@tomatonapp/tomaton-app/directory` | reading an app from its folder | Node's own modules |
| `@tomatonapp/tomaton-app/app-folder` | finding an app's folder, by its path or its name | Node's own modules |
| `@tomatonapp/tomaton-app/build` | building an app | Node's own modules and esbuild |
| `@tomatonapp/tomaton-app/frame-page` | the frame's page alone | Effect alone |
| `@tomatonapp/tomaton-app/file-pass` | the file pass alone | Effect alone |
| `@tomatonapp/tomaton-app/test` | small whole apps for the tests of other packages | nothing but this package |

A Worker may import each that loads none of Node's own modules.

## The files

An app is a folder, as it is uploaded:

| Path | It is |
|---|---|
| `manifest.json` | what must be known of the app and is not words |
| `schema/` | the tomatons and the agents |
| `metadata/` | the words the app is shown with, its pictures and its icons |
| `frontend/script.js` | the frontend, built, with its art and sounds inside |
| `frontend/styles.css` | the styles of the frontend, built, which may be left out |

### `manifest.json`

| Key | It is |
|---|---|
| `schemaVersion` | the version of the app's form: 3. Of a manifest with another number this alone is told, since the app has to be converted first |
| `type` | `"sync"` or `"async"` |
| `actors` | how many actors a session may have, from `min` to `max`: whole numbers from 1 to 100 in a sync app, and from 1 to 10 in an async one, where each actor is shown a view of their own at every tick |
| `sessionSeconds` | of an async app alone, which must have it: the shortest and the longest a session may last, `{ "min": 30, "max": 60 }`, in whole seconds from 10 to 120. The two may be the same. Whoever opens a session chooses its length between them |
| `agentCount` | how many agents the app has, from 1 to 10. Each has its folder in `schema/agents/`, its icon and its name, by its number from 0, with none left out and no other |
| `localeDirectories` | each locale the app has, mapped to the folder of `metadata/` that holds its words: `{ "en-US": "en", "en-GB": "en", "ja-JP": "ja" }`. A locale is a language and a region, and several may share a folder |
| `defaultLocaleDirectory` | the locale directory shown to a person whose locale is not in the map. It is that of one of its locales |

### `metadata/`

| File | It is |
|---|---|
| `app-icon.png` | the app's icon, a square PNG |
| `agent-icons/<n>.png` | the icon of each agent, a square PNG named by the agent's number |
| `images/<name>.png` | a picture that a description shows, for every locale. Its name has `a-z`, `0-9` and `-` |
| `<directory>/display-strings.json` | the app's title, `app`, the name of each agent, `agents`, in the order of their numbers, and the names of what may be chosen for a session, `config` and `agentConfigs` (["What may be chosen for a session"](#what-may-be-chosen-for-a-session)). The default locale directory has it, and is shown for one that has none |
| `<directory>/app-strings.json` | the app's own words, which its frontend shows: an object of texts, and of lists and objects of them. An app may have none; when a locale directory has it, the default one does too, and the two have the same shape |
| `<directory>/description.md` | what explains the tomaton to people, in Markdown. Every locale directory has its own |

A description shows a picture on a line of its own, with words for someone who cannot see it: `![The lake, with three boats](images/lake.png)`. It shows nothing from another address, which could change after the app was checked, and would tell that address who is reading.

### `schema/`

An app of either type has the same files. This is what they hold in a sync app:

| File | It is | Its `input`, exactly | It gives |
|---|---|---|---|
| `schema/main.json` | the tomaton that is run for each action | `actors`, `actorIndex`, `action` | the new context |
| `schema/init.json` | the tomaton that is run once, to prepare the session | `actors`, `config` | the prepared context |
| `schema/initial-context.json` | the context the session starts from, plain JSON | | |
| `schema/default-config.json` | the config until someone chooses, plain JSON | | |
| `schema/agents/<n>/agent.json` | an agent, numbered from 0 | `actors`, `actorIndex`, `info` | `action`, by its one extractor |
| `schema/agents/<n>/init.json` | the tomaton that is run once, to prepare an actor of that agent before it is asked anything | `actors`, `actorIndex`, `config` | the prepared context |
| `schema/agents/<n>/initial-context.json` | the context that agent starts from, plain JSON | | |
| `schema/agents/<n>/default-config.json` | that agent's config until someone chooses, plain JSON | | |

A tomaton is written as its definition, without `functions`: those are the same for every app, and are put in here. `main.json` has seven extractors, and an `init.json`, the app's or an agent's, has no `extractors`, since nobody reads anything before the tomaton it prepares the context for is run.

**`main.json` is the source of truth.** `init.json` and each agent are whole tomatons, so each declares the types it uses, and a type it shares with `main.json` is as `main.json` has it. One that differs is a mistake of the other file. An agent's `init.json` is held to its `agent.json` in the same way, since one context goes through both.

### `Action`, `Info`, `View` and `Config`

Four objects of `$defs` have the same name in every sync app, so that an app and its agents speak of one thing by one name. Their fields are the author's, and every other object has the name its author gives it.

| Object | Where it is held |
|---|---|
| `Action` | the input `action` of `main.json`; what an agent's extractor `action` returns |
| `Info` | what the extractor `info` of `main.json` returns; the input `info` of an agent |
| `View` | what the extractors `views`, `audienceViews` and `revealedViews` of `main.json` return lists of |
| `Config` | the input `config` of `init.json`, and of an agent's own `init.json`. Each is declared for itself, and the two share nothing but the name |

When the info and the view have the same fields, both are declared.

### What may be chosen for a session

An app says what whoever opens a session may choose for it, such as one of several ways its rules go, and an agent what may be chosen for an actor that it acts for. The declaration is the type `Config` of its `init.json`. A form is drawn from it, by the site and by the devkit and never by the app, and **`init.json` alone is given what was chosen**, as its input `config`: it copies what the rules need into the context, where `main.json` and its extractors read it.

```json
"Config": {
  "type": "object",
  "properties": {
    "pile": { "type": "string", "enum": ["small", "large"] },
    "mayPass": { "type": "boolean" },
    "most": { "type": "integer", "minimum": 1, "maximum": 5 }
  },
  "required": ["pile", "mayPass", "most"],
  "additionalProperties": false
}
```

- **A field is one of three kinds**, which is what a form can show: a `boolean`; an `integer` with a `minimum` and a `maximum`; or a `string` with an `enum`, a choice of one of its values, each a word of `a-z`, `0-9` and `-`, of at most 100 characters.
- A `Config` has at most 10 fields, each with a name of at most 100 characters, and an `enum` of it at most 20 values. The form shows the fields in the order of `required`.
- **Every app and every agent has one**, with no fields where there is nothing to choose, so that none is a case apart. The `init.json` of an agent with nothing to choose may change nothing, as in the example.
- **`default-config.json`**, beside the `init.json`, fits its `Config`: what the form begins at, and what is taken when nobody chose. It is `{}` for one with no fields. It is a file and not a `default` in the type, since a type is the same wherever it is written, and a default would do nothing on a field of a context.
- **Two actors of one agent may be given different configs.** An agent is not given the config of the app: what it needs of it, it learns from its info, as a person does.

**Its words are display strings**, since the site shows the form. `config` names exactly the fields of the app's `Config`, each with its `name` and, for a choice, the name of each of its `values`. `agentConfigs` is a list of the same for each agent, in the order of their numbers. Either has `{}` where there are no fields:

```json
"config": {
  "pile": { "name": "The pile", "values": { "small": "Small", "large": "Large" } },
  "mayPass": { "name": "An actor may pass" },
  "most": { "name": "Stones at most" }
},
"agentConfigs": [{ "depth": { "name": "Looks ahead" } }, {}]
```

What the field means for the rules is the description's to say.

Two functions are for whoever draws the form and opens the session, the same for the app's `init.json` and an agent's, of an app that was validated. A caller with an `init.json` writes `validateConfig({ fields: configFieldsOf(init), config })`:

| Function | It gives |
|---|---|
| `configFieldsOf(init)` | the fields of the `Config` of `init`, the JSON of an `init.json`, in the order of the form, each a `ConfigField`: its `name`, and its `kind`, `boolean`, `integer` with its `minimum` and `maximum`, or `string` with its `values` |
| `validateConfig({ fields, config })` | the same `config`, with the type `Config` it was found to have. It fails with an `InvalidConfig`, whose `mistakes` each have the field's name as their `path`, for a field missing, one too many, or a value its field does not take |

### An example

Actors take 1 to 3 stones, and whoever takes the last has the best score. Whoever opens a session chooses a small pile or a large one. An action that is not allowed takes no stone, and the next actor is active.

`manifest.json`:

```json
{
  "schemaVersion": 3,
  "type": "sync",
  "actors": { "min": 2, "max": 5 },
  "agentCount": 1,
  "localeDirectories": { "en-US": "en" },
  "defaultLocaleDirectory": "en"
}
```

`schema/main.json`:

```json
{
  "$defs": {
    "Action": { "type": "object", "properties": { "count": { "type": "integer" } }, "required": ["count"], "additionalProperties": false },
    "Info": {
      "type": "object",
      "properties": { "stones": { "type": "integer" }, "current": { "type": "integer" } },
      "required": ["stones", "current"],
      "additionalProperties": false
    },
    "View": {
      "type": "object",
      "properties": { "stones": { "type": "integer" }, "current": { "type": "integer" } },
      "required": ["stones", "current"],
      "additionalProperties": false
    }
  },
  "context": {
    "type": "object",
    "properties": {
      "stones": { "type": "integer" },
      "current": { "type": "integer" },
      "scores": { "type": "array", "items": { "type": "integer" } },
      "isOver": { "type": "boolean" },
      "views": { "type": "array", "items": { "$ref": "#/$defs/View" } }
    },
    "required": ["stones", "current", "scores", "isOver", "views"],
    "additionalProperties": false
  },
  "input": {
    "type": "object",
    "properties": { "actors": { "type": "array", "items": { "type": "integer" } }, "actorIndex": { "type": "integer" }, "action": { "$ref": "#/$defs/Action" } },
    "required": ["actors", "actorIndex", "action"],
    "additionalProperties": false
  },
  "states": {
    "start": {
      "assigns": [{ "path": { "expression": "ctx.views", "scope": ["ctx"] }, "value": { "expression": "[]", "scope": [] } }],
      "next": { "expression": "action.count >= 1 && action.count <= 3 && action.count <= ctx.stones ? to.take : to.goOn", "scope": ["action", "ctx", "to"] }
    },
    "take": {
      "assigns": [
        { "path": { "expression": "ctx.stones", "scope": ["ctx"] }, "value": { "expression": "ctx.stones - action.count", "scope": ["ctx", "action"] } },
        { "path": { "expression": "ctx.isOver", "scope": ["ctx"] }, "value": { "expression": "ctx.stones == 0", "scope": ["ctx"] } },
        { "path": { "expression": "ctx.scores[actorIndex]", "scope": ["ctx", "actorIndex"] }, "value": { "expression": "ctx.isOver ? 1 : 0", "scope": ["ctx"] } }
      ],
      "next": { "expression": "to.goOn", "scope": ["to"] }
    },
    "goOn": {
      "assigns": [
        { "path": { "expression": "ctx.current", "scope": ["ctx"] }, "value": { "expression": "(ctx.current + 1) % size(actors)", "scope": ["ctx", "actors"] } },
        { "path": { "expression": "ctx.views", "scope": ["ctx"] }, "value": { "expression": "ctx.views + [View(ctx.stones, ctx.current)]", "scope": ["ctx", "View"] } }
      ],
      "next": { "expression": "to.final", "scope": ["to"] }
    }
  },
  "extractors": {
    "activeActors": { "expression": "ctx.isOver ? [] : [ctx.current]", "scope": ["ctx"], "returns": { "type": "array", "items": { "type": "integer" } } },
    "info": { "expression": "Info(ctx.stones, ctx.current)", "scope": ["ctx", "Info"], "returns": { "$ref": "#/$defs/Info" } },
    "views": {
      "expression": "actors.map(a, ctx.views)",
      "scope": ["actors", "ctx"],
      "returns": { "type": "array", "items": { "type": "array", "items": { "$ref": "#/$defs/View" } } }
    },
    "audienceViews": { "expression": "ctx.views", "scope": ["ctx"], "returns": { "type": "array", "items": { "$ref": "#/$defs/View" } } },
    "revealedViews": { "expression": "[]", "scope": [], "returns": { "type": "array", "items": { "$ref": "#/$defs/View" } } },
    "isOver": { "expression": "ctx.isOver", "scope": ["ctx"], "returns": { "type": "boolean" } },
    "result": { "expression": "ctx.scores", "scope": ["ctx"], "returns": { "type": "array", "items": { "type": "integer" } } }
  }
}
```

`schema/init.json`:

```json
{
  "$defs": {
    "Config": {
      "type": "object",
      "properties": { "pile": { "type": "string", "enum": ["small", "large"] } },
      "required": ["pile"],
      "additionalProperties": false
    },
    "View": {
      "type": "object",
      "properties": { "stones": { "type": "integer" }, "current": { "type": "integer" } },
      "required": ["stones", "current"],
      "additionalProperties": false
    }
  },
  "context": {
    "type": "object",
    "properties": {
      "stones": { "type": "integer" },
      "current": { "type": "integer" },
      "scores": { "type": "array", "items": { "type": "integer" } },
      "isOver": { "type": "boolean" },
      "views": { "type": "array", "items": { "$ref": "#/$defs/View" } }
    },
    "required": ["stones", "current", "scores", "isOver", "views"],
    "additionalProperties": false
  },
  "input": {
    "type": "object",
    "properties": { "actors": { "type": "array", "items": { "type": "integer" } }, "config": { "$ref": "#/$defs/Config" } },
    "required": ["actors", "config"],
    "additionalProperties": false
  },
  "states": {
    "start": {
      "assigns": [
        { "path": { "expression": "ctx.stones", "scope": ["ctx"] }, "value": { "expression": "config.pile == \"small\" ? random(10, 20) : random(21, 40)", "scope": ["config", "random"] } },
        { "path": { "expression": "ctx.scores", "scope": ["ctx"] }, "value": { "expression": "actors.map(p, 0)", "scope": ["actors"] } },
        { "path": { "expression": "ctx.views", "scope": ["ctx"] }, "value": { "expression": "[View(ctx.stones, ctx.current)]", "scope": ["ctx", "View"] } }
      ],
      "next": { "expression": "to.final", "scope": ["to"] }
    }
  }
}
```

`schema/initial-context.json`:

```json
{ "stones": 0, "current": 0, "scores": [], "isOver": false, "views": [] }
```

`schema/default-config.json`:

```json
{ "pile": "small" }
```

The agent leaves a multiple of 4 whenever it can:

`schema/agents/0/agent.json`:

```json
{
  "$defs": {
    "Action": { "type": "object", "properties": { "count": { "type": "integer" } }, "required": ["count"], "additionalProperties": false },
    "Info": {
      "type": "object",
      "properties": { "stones": { "type": "integer" }, "current": { "type": "integer" } },
      "required": ["stones", "current"],
      "additionalProperties": false
    }
  },
  "context": { "type": "object", "properties": { "count": { "type": "integer" } }, "required": ["count"], "additionalProperties": false },
  "input": {
    "type": "object",
    "properties": { "actors": { "type": "array", "items": { "type": "integer" } }, "actorIndex": { "type": "integer" }, "info": { "$ref": "#/$defs/Info" } },
    "required": ["actors", "actorIndex", "info"],
    "additionalProperties": false
  },
  "states": {
    "start": {
      "assigns": [
        { "path": { "expression": "ctx.count", "scope": ["ctx"] }, "value": { "expression": "info.stones % 4 == 0 ? random(1, 3) : info.stones % 4", "scope": ["info", "random"] } }
      ],
      "next": { "expression": "to.final", "scope": ["to"] }
    }
  },
  "extractors": {
    "action": { "expression": "Action(ctx.count)", "scope": ["ctx", "Action"], "returns": { "$ref": "#/$defs/Action" } }
  }
}
```

Nothing is chosen for it, so its `init.json` changes nothing:

`schema/agents/0/init.json`:

```json
{
  "$defs": {
    "Config": { "type": "object", "properties": {}, "required": [], "additionalProperties": false }
  },
  "context": { "type": "object", "properties": { "count": { "type": "integer" } }, "required": ["count"], "additionalProperties": false },
  "input": {
    "type": "object",
    "properties": { "actors": { "type": "array", "items": { "type": "integer" } }, "actorIndex": { "type": "integer" }, "config": { "$ref": "#/$defs/Config" } },
    "required": ["actors", "actorIndex", "config"],
    "additionalProperties": false
  },
  "states": { "start": { "assigns": [], "next": { "expression": "to.final", "scope": ["to"] } } }
}
```

`schema/agents/0/initial-context.json`:

```json
{ "count": 0 }
```

`schema/agents/0/default-config.json`:

```json
{}
```

`metadata/en/display-strings.json`:

```json
{
  "app": "Stones",
  "agents": ["Leaves a multiple of 4"],
  "config": { "pile": { "name": "The pile", "values": { "small": "Small", "large": "Large" } } },
  "agentConfigs": [{}]
}
```

`metadata/en/description.md`:

```markdown
# Stones

Take 1 to 3 stones from the pile. Whoever takes the last has the best score. A small pile has 10 to 20 stones, and a large one 21 to 40.

An action of any other count, or of more stones than there are, takes none, and the next actor is active.
```

Beside these it has its two icons, `metadata/app-icon.png` and `metadata/agent-icons/0.png`, and its frontend, `frontend/script.js`. The whole of it is in [`src/schema/sync/test/example/`](https://github.com/tomatonapp/tomaton-app/tree/main/src/schema/sync/test/example). The `schema/` of a second app, whose actors hold cards that the others do not see, is in [`src/schema/sync/test/example_with_hands/`](https://github.com/tomatonapp/tomaton-app/tree/main/src/schema/sync/test/example_with_hands).

### The JSON Schemas

For an editor or an AI that writes a file, `spec/` has the JSON Schema of each that has a fixed form: [`manifest.schema.json`](spec/manifest.schema.json), [`display-strings.schema.json`](spec/display-strings.schema.json), [`sync-main.schema.json`](spec/sync-main.schema.json), [`sync-init.schema.json`](spec/sync-init.schema.json) and [`sync-agent.schema.json`](spec/sync-agent.schema.json), for an async app [`async-main.schema.json`](spec/async-main.schema.json), [`async-init.schema.json`](spec/async-init.schema.json) and [`async-agent.schema.json`](spec/async-agent.schema.json), and for an agent's `init.json` in either [`agent-init.schema.json`](spec/agent-init.schema.json). An initial context has none, since its form is the `context` of its tomaton, nor has a `default-config.json`, whose form is the `Config` of its `init.json`, and nor have the app strings, whose form is the app's own.

## Checking an app

```
npm run validate -- <app dir>...
```

It takes the folder of an app as it is uploaded, reads all of it, and says that it is valid, or the file found wrong and each mistake with its place. It exits with 0 when every app is valid, 1 when one is not, and 2 when it is given no folder. What is hidden, such as `.DS_Store`, is left out.

In code, where an app is a map from the path of each file to its bytes:

```ts
import { type AppFiles, validateApp } from '@tomatonapp/tomaton-app';
import { Console, Effect } from 'effect';

const check = (files: AppFiles) =>
  validateApp(files).pipe(
    Effect.andThen(Console.log('valid')),
    Effect.catchTag('InvalidApp', ({ file, mistakes }) => Console.error(file, mistakes)),
  );
```

`validateApp` passes or fails, and gives nothing else. It fails with an `InvalidApp`, which has the `file`, `''` when it is the app as a whole, and its `mistakes`, each with its `path` in that file and a `message`.

An app is validated once, when it is uploaded, and whoever runs its sessions takes its files as valid.

`messageOfInvalidApp(invalid)` says an `InvalidApp` in words, as the command does, and `APP_LIMITS` has every limit below. `checkSquarePngFile` is the check of an icon alone, for a picture that is in no app.

**`validateAppSchema(files)`** checks `manifest.json` and `schema/` alone, for an app that is still being made: its words, its pictures and its frontend need not be there, and nothing is said of them. It passes or fails as `validateApp` does.

## Reading a valid app

These read the files of an app that was validated, and check only what they read. Each fails with an `InvalidApp` when a file cannot be read.

| Function | It gives |
|---|---|
| `readManifest(files)` | the manifest |
| `readLocaleDirectories({ files, manifest })` | by the name of each locale directory, the default first, its `displayStrings`, its `appStrings` and its `description`. One that has no display strings or app strings of its own has the default's, and an app with no app strings has `{}` |

Where a file is comes from the package too: `MANIFEST_FILE`, `MAIN_FILE`, `INIT_FILE`, `INITIAL_CONTEXT_FILE`, `DEFAULT_CONFIG_FILE`, `agentFilesOf(number)`, which has an agent's four (`agent`, `init`, `initialContext` and `defaultConfig`), `APP_ICON_FILE`, `agentIconFileOf(number)`, `displayStringsFileOf(directory)`, `appStringsFileOf(directory)` and `descriptionFileOf(directory)`. `PICTURE_FILE` is the pattern of a picture's path. `Manifest` and `DisplayStrings` are the forms of the two files, for one that was kept elsewhere and is read back.

## What is held

The checks are made in this order, and stop at the first file found wrong.

1. **The whole folder**: it has at most 256 files, which take at most 10 MB together, and each is `manifest.json` or in `schema/`, `metadata/` or `frontend/`.
2. **`manifest.json`** is as above, with at most 10 agents and 64 locales.
3. **`schema/`**, by the `type` of the manifest, as below, and as ["An async app"](#an-async-app) says for one.
4. **`metadata/`**, as below.
5. **`frontend/`** has `script.js`, of at most 4 MB, and nothing else but `styles.css`. What they do is not checked: a frontend is untrusted, and is run in a sandboxed frame.

A file that is read as JSON takes at most 1 MB, and is in UTF-8.

### `metadata/`, in order

1. **Its files** are those above: one that has no place is a mistake, and so is an app without its icon.
2. **The locale directories** are those the manifest names, with none left out and no other.
3. **The words of each**, the default locale directory's first. The title and the names have 1 to 64 characters, and there is a name for each agent the manifest counts, and for each field and each value of each `Config`. The app strings take at most 64 KB, are at most 64 levels deep, and have the keys, and lists as long, as the default's. A description takes at most 64 KB, and shows only pictures the app has.
4. **The pictures** are at most 12, and a description shows each. Each is a PNG of at most 512 KB and 2000 pixels a side.
5. **The app's icon** is a square PNG of at most 64 KB and 256 pixels a side.
6. **The agents' icons** are one for each agent the manifest counts and no other, each a square PNG of at most 16 KB and 128 pixels a side.

### `schema/` of a sync app, in order

1. **Its files** are those above: one that is missing is a mistake, and so is one that has no place. Its agents are as many as the manifest counts, numbered from 0, so one left out is a file that is missing, and one more has no place.
2. **Each file** can be read as JSON.
3. **`main.json`**, then **`init.json`**, then **`initial-context.json`**, then **`default-config.json`**, then **each agent**: its `agent.json`, and then its other three in the same order.

Of a tomaton, each check is made only when those before it found nothing wrong, and tells every mistake it finds:

1. **It is at most 64 levels deep**, a list or an object in another being a level, and **its parts** are those above, and no other.
2. **It is a tomaton**: `validateTomaton` takes it, with the signatures of the functions.
3. **Its `input`** has exactly the fields of the table. `actors` is a list of int, the index of every actor: `[0, 1, ..., n - 1]`. It is no number, since CEL makes no list from one, and `actors.map(p, 0)` is a score for each. `actorIndex` is an int, and is put in by whoever runs the session, never by an agent or a person.
4. **The `Config`** of an `init.json` has only fields of the three kinds, and no more of them, nor longer names, nor more or longer values, than it may.
5. **Its extractors** are exactly the seven in `main.json`, and `action` in an agent, with their types.
6. **What it shares with `main.json` is the same**, and for an agent's `init.json`, with its `agent.json`. An object of `$defs` that both have is, and in an `init.json` the `context` too. The order of the fields counts, by `required`, since an object is built in it. An agent's context is its own.

   A `description` counts nowhere: a type is compared with that of `main.json`, or with the one an input or an extractor must have, without it.
7. **No scope lists what draws where it may not**:

   | Where | Must not list |
   |---|---|
   | the `path` of an assign, a `next` and an extractor, in every file | `random`, `shuffle` |

   Drawing changes the random state, and an extractor only reads. What else an extractor reads of its input is the app's to say, and no check holds it to anything.

An initial context fits the `context` of its tomaton, and a `default-config.json` the `Config` of the `init.json` beside it.

What no check of a file can say is found when a session runs: that the views are emptied and a first one is pushed, that `views` has a list for each actor, that no list of views has more than 20, that `activeActors` names actors, and that `result` has a score for each.

## The functions

They are the same in an app of either type.

| Function | Takes and gives | May be called in |
|---|---|---|
| `random(1, 6)` | two ints, gives an int from the first to the second | the `value` of an assign |
| `shuffle(ctx.deck)` | a list of any type, gives one of the same | the `value` of an assign |
| `sum(ctx.scores)` | a list of int, gives an int | any expression |

`random` fails when the first number is above the second, or the range is wider than 2^32 numbers, and `sum` when the total is past what an int of CEL holds.

`makeSyncFunctions(source)` gives them, signature and code. `random` and `shuffle` draw from `source.state` and leave the next state there. **Whoever runs a tomaton sets `source.state` before each call, and reads it after one that succeeded**, so that a call that failed has drawn nothing that counts, and one made again draws the same.

`makeSyncTomaton({ given, source })` makes the tomaton of `main.json`, of `init.json` or of either file of an agent, of an app of either type, from the JSON as it is in the file, with these functions put in. It checks nothing itself: the app was validated.

```ts
import { proceedEffect } from '@tomatonapp/tomaton';
import { makeSyncTomaton, seedRandom } from '@tomatonapp/tomaton-app';
import { Effect } from 'effect';

const source = { state: seedRandom([1, 2, 3, 4]) };

// `init` and `initialContext` are the JSON of the files of an app that was validated, and `config` what `validateConfig` gave.
const prepare = Effect.gen(function* () {
  const tomaton = yield* makeSyncTomaton({ given: init, source });
  const context = yield* proceedEffect({ tomaton, context: initialContext, input: { actors: [0, 1], config } });
  return { context, random: source.state }; // kept together
});
```

The generator is not cryptographic: a state stays with whoever runs the session, and is sent to no actor.

## The extractors of `main.json`

| Extractor | Gives |
|---|---|
| `activeActors` | a list of int: who may act now |
| `info` | an `Info`: what the actor `actorIndex` chooses from |
| `views` | a list of lists of `View`: for each actor, in actor order, the views the last call showed them |
| `audienceViews` | a list of `View`: the views the last call showed the audience |
| `revealedViews` | a list of `View`: the views of the last call with everything in them, which nobody is given until the session is over; `[]` in an app that does not want them |
| `isOver` | a bool: whether the session is over. An empty `activeActors` does not say so, since a mistake in the rules can leave nobody active |
| `result` | a list of int: a score for each actor, read once `isOver` |

An extractor is given the whole input, as the rules are, and may read any of it:

| Extractor | `actors` | `actorIndex` | `action` |
|---|---|---|---|
| `views`, `audienceViews`, `revealedViews` | every actor's index | who has just acted; -1 at the start | what they sent; an empty one at the start |
| `info` | every actor's index | whose info it is | an empty one |
| `activeActors`, `isOver`, `result` | every actor's index | -1 | an empty one |

- **-1 is nobody.** An extractor that takes an actor's part of a list, `ctx.hands[actorIndex]`, where nobody is meant fails at once, and its author sees it in the first session.
- **An empty action does not fail.** It has the first value of each type: 0, `false`, `""`, an empty list; and where a `minimum` or a `maximum` does not allow 0, the number nearest to 0 that they allow. A text with an `enum` has the first of its texts, or the first that a `maxLength` allows. So an extractor that reads `action` where nobody has acted takes it for a real one, such as a `count` of 0, and nothing says so. What an action did is best kept in the context by the rules, and read from there.

## The rules

**The rules of `main.json` take every action of the type `Action`.** Nothing refuses an action for being against the rules: the rules decide what one that is not allowed costs, and the session goes on.

- **Give the fields of `Action` limits**, such as `{ "type": "integer", "minimum": 0, "maximum": 6 }`, or `{ "type": "string", "enum": ["LIFT", "SANDBAG"] }` for a text that is one of a few. An action past them is refused before the rules see it, and its sender sends another. A field without limits may hold any int.
- What depends on the context, such as whether a place is free, the rules check before they use it, since an expression that fails ends the session.
- The limits of the context hold once a call is over. A context that is left past one ends the session, so give it limits where a value past them would be a mistake of the rules.
- An agent may send the same action again. So one that is not allowed should not leave everything as it was with the same actor active, or the session may stand still for ever. In the example, the next actor is active.

## The views

The rules push what happened onto a list in the context, and three extractors give it once the call is over: `views` for each actor, `audienceViews` for the audience, and `revealedViews` for anyone, but only once the session is over. Nothing is extracted in the middle of a call.

- The first assign of `start` in `main.json` empties the list.
- A state pushes onto it as its last assign. One call may push several, and they are shown in order. An action that only waits for the others need push nothing.
- `init.json` pushes the first, or a page would have nothing to draw.
- **One call shows each viewer at most 20 views**, and so does the start. With more, the session ends in failure.

**When nothing is hidden**, the list is of `View`, and everyone is given it, as in the example:

```
views:          actors.map(a, ctx.views)
audienceViews:  ctx.views
revealedViews:  []
```

**When something is hidden**, the rules push a step once, whole, with everything in it. It is an object of `$defs` that you name, such as `Step`. The three extractors alone make of it what each viewer sees:

```
the rules push:  ctx.steps + [Step(ctx.pile, ctx.hands)]
views:           actors.map(a, ctx.steps.map(step, View(step.pile, actors.map(b, b == a ? step.hands[b] : []))))
audienceViews:   ctx.steps.map(step, View(step.pile, actors.map(b, [])))
revealedViews:   ctx.steps.map(step, View(step.pile, step.hands))
```

The context is sent to no one, so a step may hold a secret. A view of `views` or `audienceViews` is sent to whoever it is for while the session goes on, so it holds nothing that they may not see.

**The revealed views** show the session with everything in it, such as every hand at once. Once the session is over, anyone it is shown to may choose them; before that they are given to nobody.

- The extractor is required, and `[]` each time says that the app has none: nothing is offered then. An app that hides nothing gives `[]` too, since its audience is shown everything already.
- **The start says whether a session has them.** One whose start gives none has none, whatever its actions give. An action may give none.
- `View` is one type for every viewer, so it has room for every actor's secret: here a list of hands, with one that may not be seen left empty.
- The frontend is told that nobody who takes part is shown them, as with the audience's, and draws what the view holds.

## An agent

An agent keeps a context of its own from one info to the next, and no other sees it. Whoever runs the session gives it the info of the actor it acts for, and then reads its action.

- **It builds its action whole**, best in the extractor: `Action(ctx.count)`. So it needs no action to start from.
- **Its `init.json` is run once**, before it is given its first info, and what it leaves is the context `agent.json` begins at. There it copies what it needs of its `config`, and works out what it needs to only once. It draws as `agent.json` does, from the random state of the actor it acts for. It has the same context as `agent.json`, no extractors, and the same input in a sync app and an async one: it is given no info.
- One whose `init.json` has nothing to do has a `start` with no assigns that goes `to.final`.
- One with nothing to keep has a context with no fields, and `{}` as its initial context.

## An async app

It has the files of a sync app, at the same paths, and the same functions. What differs is `sessionSeconds` in its manifest, the input of each tomaton, and the extractors. It has no active actors, no scenes and no `Info`.

This package checks one and writes its frontend's types.

### Its inputs

| File | Its `input`, exactly |
|---|---|
| `schema/init.json` | `actors`, `sessionMilliseconds`, `config` |
| `schema/main.json` | `actors`, `actions`, `elapsedMilliseconds`, `sessionMilliseconds` |
| `schema/agents/<n>/agent.json` | `actors`, `actorIndex`, `view` |
| `schema/agents/<n>/init.json` | `actors`, `actorIndex`, `config` |

- **`actors`** is a list of int, the index of every actor, as in a sync app.
- **`actions`** is a list of `ActorAction`: the actions of the tick, at most one of each actor, the last they sent since the tick before, in an order drawn for the tick. It is empty when nobody sent one. `main.json` is run once for each tick, with all of them, also when there are none.
- **`elapsedMilliseconds`** is an int: how much of the session has passed at the tick, which is the tick's number, from 1, times 30. It is counted from the ticks and read from no clock, so the same seeds and actions give the same session.
- **`sessionMilliseconds`** is an int: the length chosen for the session, its seconds times 1,000.
- **`config`** is a `Config`: what else was chosen for the session, and for an agent's `init.json`, for the actor it acts for, as in a sync app.
- **`view`** is a `View`: the one that the actor `actorIndex` was last shown. An agent is given nothing else of the session.

**The last tick** is the first at which `elapsedMilliseconds >= sessionMilliseconds`, and the rules may tell it by that. The session is over after it, whatever `isOver` says. Since 30 does not divide every length, it may be up to 29 ms past the length.

### `ActorAction`

An action with who sent it. Every async `main.json` declares it in `$defs`, exactly so, but for descriptions, since whoever runs the session puts the `actorIndex` beside the action:

```json
{
  "type": "object",
  "properties": { "actorIndex": { "type": "integer" }, "action": { "$ref": "#/$defs/Action" } },
  "required": ["actorIndex", "action"],
  "additionalProperties": false
}
```

`Action`, `View` and `Config` are the author's own, as in a sync app, and an `Action` names no actor.

### Its extractors

| Extractor of `main.json` | Gives |
|---|---|
| `views` | a list of `View`: one for each actor, in actor order, what each is shown now |
| `audienceView` | a `View`: what the audience is shown now |
| `revealedView` | a `View`: the session now with everything in it, which nobody is given until the session is over. An app that hides nothing gives what `audienceView` gives |
| `isOver` | a bool: whether the session is over before its time is up |
| `result` | a list of int: a score for each actor, read once the session is over |

- An agent has the one extractor `action`, as in a sync app.
- **Every one is required.** One that is left out is a mistake, and so is one that is not in the table, such as `info` or `activeActors`.
- **Each is given the whole input of the tick it is read after.** At the start, before the first tick, `actions` is empty and `elapsedMilliseconds` is 0.
- **A view is of now**, and there is one for each viewer: it is made of the context by the extractor, and the rules push onto no list.

### Its checks

`schema/` is checked in the order of a sync app's, with these inputs and extractors. An `ActorAction` that is declared otherwise is told after the extractors, and one that is missing before anything else in `main.json`, both at `$defs.ActorAction`.

What no check of a file can say is found when a session runs: that `views` has a view for each actor, and `result` a score for each.

A whole async app is in [`src/schema/async/test/example/`](https://github.com/tomatonapp/tomaton-app/tree/main/src/schema/async/test/example): a lantern hangs over one of ten places in a ring and jumps now and then, and the actors walk to it.

## The frontend's types

```
npm run types -- <app dir> <out file>
```

It writes the TypeScript types an app's frontend is written against, which an app keeps at `fe/messages.ts`: `View`, `TomatonAction` and, of a sync app, `Info`, from the `View`, the `Action` and the `Info` of `schema/main.json`; `Strings`, from the app strings of the default locale directory; and the messages between the frame and the page that holds it, five of a sync app and four of an async one, with those filled in. It reads the manifest, `schema/main.json` and those app strings, so an app's own folder will do before its frontend is built. In code it is `readFrontendTypes(files)`.

- They are `type` declarations, and nothing in them runs.
- An `integer` and a `number` are both `number`, a list is a `ReadonlyArray`, and an object of `$defs` is written out where it is used.
- A text with an `enum` is the union of its texts, `"LIFT" | "SANDBAG"`, so the compiler refuses any other.
- The `description` of a field is a comment above it. That of an object of `$defs`, or of the items of a list, is seen in `schema/` alone.
- **A frontend is sent one viewer's views, one at a time**, as `view`: it does not know of the lists the extractors give. In a sync app the one before it comes too, as `previousView`; in an async app a view comes alone, with `elapsedMilliseconds` and `sessionMilliseconds`.
- `MESSAGES_VERSION` is the version of the messages, which a frontend says when it is ready.

## The frame

An app's frontend is code nobody has reviewed, so it runs in a sandboxed frame served from an address of its own. [`docs/frame.md`](docs/frame.md) has why, how it is served and the messages.

- `framePageAndCspOf` gives the page of a frame, with the app's script and styles in it, and the policy the page is served with.
- **A file pass** is what an address of an app's file carries, so that only someone who was let in opens it: `makeFilePass` makes one, signed and with the time it ends, and `readFilePass` gives what a right one says, or `undefined` for any other.

## Building an app

```
node src/cli/build.ts <app name or folder> [--out <dir>]
node src/cli/typecheck.ts [<app name or folder>...]
```

The first builds an app from the folder it is made in, and writes it to `dist/` there, or to the directory `--out` names. `manifest.json`, `schema/` and `metadata/` go in as they are, and its viewer, `fe/view/main.tsx` or `main.ts`, is bundled with its styles into `frontend/`. Nothing else of the folder goes in. What is built is checked with `validateApp` before anything is written.

The second type-checks each app with the `tsconfig.json` of its own folder: those given, or every one it finds.

An app is given by its folder, or by its name under `tomaton-apps/` or `example-apps/` of the folder the command runs in. An app there is known by its `schema/main.json`, and a name that two apps have is refused.

In code, `requireAppFolder` of `/app-folder` finds the folder and `buildApp` of `/build` builds it. `readAppDirectory` of `/directory` reads a folder as it is uploaded, `readFolderOfApp` one folder of it, and `readTypeSourcesOfDirectory` what the frontend's types are made of.

## The programs

Installed, the package's commands are programs (`bin`), which run what was built:

| Program | Does |
|---|---|
| `tomaton-app-validate <dir>...` | checks a folder as an app |
| `tomaton-app-spec` | writes `spec/` |
| `tomaton-app-types <dir> <out file>` | writes the types an app's frontend is written against |
| `tomaton-app-build <app name or folder> [--out <dir>]` | builds an app |
| `tomaton-app-typecheck [<app name or folder>...]` | type-checks apps |

## Apps for tests

`@tomatonapp/tomaton-app/test` has three small apps for 2 to 4 actors, each a valid one whose session ends. Their rules take any action of the type.

| App | Its session | Its agents |
|---|---|---|
| `pickUp` | one actor is active at a time, and takes cards from a deck that `init.json` shuffles | the first takes one card; the rules of the second fail |
| `allAtOnce` | every actor is active in each scene. It has a config with a field of each kind: after how many scenes it is over, what a score starts at, and whether any number is added | one, whose config has one field, the greatest number it names |
| `ownNumber` | each actor sees a number of their own, which the views and the infos of the others leave out | one |

Each is the JSON of its `schema/`, with its default config and the names of its config's fields, and the first and the last have nothing to choose. `nothingToChoose(context)` gives an agent the three files and names of one with nothing to choose. `wholeAppOf(app)` gives the files of a whole app of it, with nothing that may be left out, and `validApp()` those of Pick Up with everything an app may have. `changedApp(changes)` gives the latter with files put in, or taken out by `undefined`. `take(count)`, `PASS`, `nameNumber` and `guess` make an action.

## Working on this package

```
src/                  validate_app.ts makes the checks in order
src/app/              an app as a whole, which every check uses: its files and how one is read, its layout, its limits,
                      and how what is wrong in it is told
src/manifest/         manifest.json
src/schema/shared/    the schema/ of an app of either type
  files/              which files it has, and reading them
  definition/         from the JSON of a file to a valid definition
  checks/             what a valid definition is held to, beyond the tomaton's own checks
  config/             the fields of a Config, and whether what was chosen fits them
  functions/          random, shuffle and sum, which a session calls too
  agent_init.ts       an agent's init.json, which an app of either type has alike
  make_sync_tomaton.ts  a tomaton to run, from the JSON of a file
src/schema/sync/      what is a sync app's own: sync_schema.ts makes the checks in order, with sync_tomatons.ts and
                      sync_agent.ts, and checks/ has its inputs and its extractors
src/schema/async/     what is an async app's own, laid out as sync/: checks/ has ActorAction too
src/metadata/         metadata.ts makes the checks in order; the app's icon, which locale directories there are, reading what
                      each says, and reading a PNG
  locale_directory/   the three files of a locale directory
  images/             the pictures
  agent_icons/        the agents' icons
src/frontend/         the script and the styles
src/frame/            the frame's page and its policy, the file pass, and the types a frontend is written against
src/spec/             makes the JSON Schemas
src/cli/              the commands, and what they share: reading a folder, finding an app's, and building an app
src/test/             the apps for tests, beside the tests
spec/                 the JSON Schemas
docs/                 writing-an-app.md, for whoever writes an app, frame.md, on the frame and its messages, and architecture.md,
                      on how the packages of Tomaton fit together
```

- It imports nothing of Node's own but in `src/cli/`, since it is to run in a Worker.
- **The main entry loads neither esbuild nor TypeScript**, which only what builds an app needs. `src/test/index.test.ts` holds what each entry exports and what it loads.
- **`src/test/test_app.ts` is built with the package**, alone of the test folders with what it imports, since other packages' tests import it. It uses neither Vitest nor Node's own modules, since those tests may run in a Worker.
- **What can fail returns an Effect**, and nothing has a second form without it.
- **`src/schema/shared/` imports nothing of `sync/` or `async/`, and neither of those imports the other**, so that a change for one type of app leaves the other as it is. `src/test/index.test.ts` holds it.
- Which files a folder of an app may have is said in the folder of `src/` that checks it.
- What the tomaton says of a definition is not said again here: a spec is made of the tomaton's own, and a check reads only a definition the tomaton has taken.
- `random` and `shuffle` always draw the same from the same seed, by numbers that a test holds.
- **It names `@tomatonapp/tomaton` by its repository** (`github:tomatonapp/tomaton`), which npm fetches and builds when it installs this package. How the packages are developed together, linked and read from their sources, is in [`docs/architecture.md`](docs/architecture.md).

In a clone, `npm install` installs the tomaton and builds this package, and `npm run lint`, `npm run typecheck` and `npm test` are its three checks, which `.github/workflows/check.yml` runs on every push. `npm run validate`, `npm run types` and `npm run build`, which writes `dist/`, are run here too, and `npm run spec`, which writes `spec/` again.

## License

[MIT](LICENSE).
