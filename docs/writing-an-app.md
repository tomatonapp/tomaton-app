# Writing a tomaton app

For whoever writes an app. It tells what a tomaton is, what an app adds to it, and the commands that check, build and run one. The format's details are in [`tomaton`'s README](https://github.com/tomatonapp/tomaton/blob/main/README.md) and its spec, and what an app's files are in [this package's README](../README.md).

## A tomaton

- **A tomaton is an automaton.** It is declared as data, one JSON file, in a format with a published spec ([`spec/`](https://github.com/tomatonapp/tomaton/tree/main/spec) of `tomaton`, as JSON Schema).
- **Its types are declared in JSON Schema**: the type of its context, of its action, of a view and of the info. **Its expressions are CEL**, which is what is evaluated.
- **It has states and a context.** A state updates the context (its `assigns`), and the tomaton goes to the next state by what the context then holds (its `next`).
- **At a `wait` state it stops and asks for its action** from the actors who are active then (`activeActors`). There is one action; a tomaton whose action takes several forms says which in a field of it.
- **An action it is sent updates the context**, and the tomaton goes on to the next state by the context. The next state may be the same one again.

That is all a tomaton is: states that move, a context that is updated, and actions taken in. Whoever acts on it is an **actor**, known to the rules by an index and nothing else. One go of a tomaton from its start to its end is a **session**, made of **scenes**: in each, the active actors send their actions, and the scene is performed once they all have.

A tomaton does not refuse an action for being against its rules. Whatever an active actor sends is applied, as long as it fits the action's type; the tomaton judges it itself, in its `assigns` and `next`, and decides what an action that is not allowed costs.

## The result, the view and the info

Three more things are written in the tomaton's file, and they are what an app is built around:

- **The result** is one score for each actor, a whole number, worked out once, when the session ends. A higher score is better.
- **A view** is what an actor is shown. **A view is only for the animation.** One is taken wherever the tomaton stops, and wherever a state says so on the way (`showView`), at most 10 from one stop to the next, so a scene may show several. Each actor has their own, and so has the audience, whoever watches and is none of the actors.
- **The info** is what an actor knows. **The info is only for making an action.** Everything an actor needs to choose their action goes into it, also when a view happens to show it too.

Nothing in a view or in the info is ever left out: to keep something from an actor, the expression gives a value that says nothing.

## An app

An app is a tomaton with its agents, its frontend, its words and its pictures. As you write it, in a folder whose name is the app's id (lower-case letters and digits joined by dashes):

```
<app id>/
  manifest.json                 the locales, the number of agents
  schema/tomaton.json           the tomaton
  schema/agents/<n>.json        each agent, by its number from 0
  metadata/app-icon.png         its icon, and metadata/agent-icons/<n>.png each agent's
  metadata/images/<name>.png    the pictures of its description
  metadata/<locale directory>/  display-strings.json (its title, each agent's name),
                                app-strings.json (the words its frontend shows),
                                description.md (how it goes and how it is scored)
  fe/messages.ts                the types its frontend is written against, generated
  fe/view/main.tsx              where its frontend starts (or main.ts)
  fe/asset/                     the pictures and sounds its frontend imports
  tsconfig.json                 so that it is type-checked
```

Building it writes the app as it is submitted and served: the manifest, `schema/` and `metadata/` as they are, and the frontend bundled into `frontend/script.js` and `frontend/styles.css`. [The README](../README.md) says what each file must hold.

## The frontend has two jobs

1. **Play the animation between two views**, given the one before and the one after.
2. **Give the person a way to make an action**, one the rules allow, while that person is active, from their info and never from the view.

It has no other. It decides no rule and keeps nothing.

It runs in one sandboxed frame on the page, and talks to the page by five messages and no other way ([`frame.md`](frame.md)):

- It listens for messages before it says `ready`, and takes a message only from `window.parent`.
- A `show` that comes alone is drawn at once. One that comes with `previousView` has its view change played, and the view change being played ends when the next `show` arrives. It says `shown` once the view change is over.
- It offers an action while the latest `show` says the person is active, choosing from the `info` that `show` carries, and sends what the person chose as `action`.
- Every word it shows is in its app strings. It draws each actor's name and icon, which `config` gives it.
- It has no music, no controls and no description: those are the page's.

What the frame may not do, since an app's frontend is code nobody reviews line by line:

- No network, no storage and no cookies: no fetch, no external fonts or images, no links out. Emoji and inline SVG are fine.
- Pictures and sounds are imported from `fe/asset/` and built into the script, so keep them small.
- It is handed only what one actor, or the audience, may see. It works out what others did from the change between two views, and must not need more.
- It plays the views it is given, and no others. A tomaton that wants a part of what an action led to seen on its own gives that state a `showView`.

An app's frontend is its own: there is no library shared among apps. It is bundled by esbuild, so it may be written with whatever bundles into one script.

## Agents

- **An agent is an actor that acts by itself**, an automaton too, written as data like the tomaton. It is asked one thing: the tomaton waits and you are active, so what do you send?
- **An agent is given the info and never a view.** The info is for making an action, and a view is for an actor to watch the animation.
- It is taken to know the rules. Nothing tells it whether an action is allowed: it works that out from its info, as a person does.
- **Agent 0 is recommended to be the default agent**: one that sends an action the rules allow whenever it is asked, and never fails.

## What an app should be

- **Finite.** Every session reaches a final state, and the result gives each actor their score.
- **Complete by itself.** Its description says how it goes and how it is scored, and its frontend shows what is happening and who is ahead.
- **Open to people.** A person can take part to its end, offered only the actions the rules allow by their info.
- **Fair to every index.** A tomaton may give an actor index a meaning (actor 0 goes first), but who is which actor is not the tomaton's to decide: whoever starts the session puts the actors in order.
- **Within the time limits**: 25 seconds for the start of a session and for a scene, and 20 for an agent to choose its action. The devkit holds an app to them.

## The commands

An app is made in a clone of [the devkit](https://github.com/tomatonapp/devkit), which brings the packages it stands on, the libraries an app's frontend and tests import (React, Motion, Three, Phaser, Vitest) and the commands below:

```sh
git clone https://github.com/tomatonapp/devkit.git
cd devkit
npm install
```

Your app goes in `tomaton-apps/<app id>/` of the clone, which git passes over. The examples are a repository of their own, [`tomatonapp/example-apps`](https://github.com/tomatonapp/example-apps), cloned into `example-apps/` of the clone:

```sh
git clone https://github.com/tomatonapp/example-apps.git example-apps
```

Penguin Floe, `example-apps/penguin-floe/`, is an app written as this guide says, with its agents, its frontend and its tests. A library an app needs beside the devkit's is installed in the clone.

Each command is run from the clone's folder. An app is given by its folder, or by its name, found under `tomaton-apps/` and `example-apps/`; a name that two apps have is refused.

| Command | What it does |
|---|---|
| `npm run tomaton:validate -- <folder>/schema/tomaton.json` | checks the tomaton |
| `npm run tomaton-app:types -- <folder> <folder>/fe/messages.ts` | writes the types the frontend is written against, from the tomaton and the app strings |
| `npm run tomaton-apps:typecheck -- <app name or folder>` | type-checks the app, with its own `tsconfig.json` |
| `npm run tomaton-apps:test -- <app name>` | runs the app's tests, the test files whose path holds its name |
| `npm run tomaton-apps:build -- <app name or folder>` | builds the app and writes it to its `dist/`, checked first |
| `npm run tomaton-app:validate -- <folder>/dist` | checks an app already built |
| `npm run tomaton-apps:run -- <app name or folder>` | builds the app and starts the devkit for it at http://localhost:5181/, and builds it again on each change |
| `npm run tomaton:start -- <folder>/schema <actor>...` | starts a session from the command line, each actor `person` or the number of an agent; with `tomaton:continue`, `tomaton:view` and `tomaton:record` it is proceeded and read there |

In the devkit's page, open a room with a person or an agent for each actor, take part in it through the app's own frontend, and play a finished session back. [The devkit's README](https://github.com/tomatonapp/devkit/blob/main/README.md) has its options and its command line.

## An order of work that finishes

Each step ends with a check, and the next begins once it passes, so that work cut off at any point leaves something that runs. Penguin Floe has a file for everything named here, and its README says what each holds.

1. **The idea, in plain words**, before any file: how many actors, the one action and its forms, what each actor knows and what is kept from them, when a session ends, and how the result is counted. The apps worth making have short rules over a large number of states: rules told in a few lines, and no two sessions alike.
2. **The tomaton**, `schema/tomaton.json`. It may be written by hand, or by a script of the app's own that writes the JSON, as the example's `schema-src/write.ts` does: a long expression is then put together from named pieces, and a test holds the file equal to what the script writes.
   - Check: `npm run tomaton:validate` passes. Then take a session to its end from the command line as people (`npm run tomaton:start -- <folder>/schema person person`, then `tomaton:continue`), and read each actor's side of it (`tomaton:view`): the result is what the rules say, and nothing kept from an actor is in their view or their info.
3. **The rules once more, in TypeScript**: one module that says, from an actor's info, which actions the rules allow (the example's `schema-src/mirror.ts`). The frontend offers actions with it, and the tests judge every action sent with it. It reads the info and never the context, as an agent does, so an info that lacks what it needs is found here.
4. **The default agent**, `schema/agents/0.json`, with what an app needs to be read as one: `manifest.json` with `agentCount` 1, the display strings with the app's title and the agent's name, and the two icons, stand-ins for now.
   - Check: `npm run tomaton:start -- <folder>/schema 0 0`, a `0` for each actor, proceeds a whole session and prints its result. Sessions of several `--seed`s all end.
5. **The tests of the tomaton**, which proceed sessions from fixed seeds among default agents (the example's `test/sessions.ts`): every session ends, every action sent is one the TypeScript rules allow, the result adds up, and what is kept from an actor stays out of their view and info.
   - Check: `npm run tomaton-apps:test -- <app name>` and `npm run tomaton-apps:typecheck -- <app name>`.
6. **The agents that follow a strategy**, numbered from 1, each with its name in the display strings and its icon, and `agentCount` raised to count them ("Showing that an agent is good").
7. **The frontend** ("Laying out a frontend"), until a person takes part in a room to its end.
8. **The words**: `description.md` says how a session goes and how it is scored, simply, with pictures where one says more than a sentence, and nothing of the agents or the frontend. The app's icon and each agent's are drawn, each a square PNG: at most 256 pixels a side and 64 KB for the app's, 128 pixels and 16 KB for an agent's. A second locale is a second locale directory with the same three files.
9. **Everything once more**: the commands of the table above, each passing, and in the browser a room with a person as each actor among the agents, a room watched from the audience, and a finished session played back.

## Showing that an agent is good

- **An agent's worth is measured, not argued.** A series of sessions on fixed seeds, the agent against the default agent, with the actors' order turned from one session to the next so that each takes every place equally often. An agent that follows a strategy should score higher than the default agent clearly: over a hundred sessions, not five.
- **Several agents are several strategies**, different in kind: one that takes the most now, one that weighs what an action leaves behind, one that searches the replies. A series among them shows which is strongest.
- **The strongest agent against itself says something of the tomaton.** If the actor at one index scores higher far more often than the others, or most sessions end level, the rules favour a place or leave too little to decide, and the fix is in the tomaton.
- **Every action an agent sends is one the rules allow.** Its tests judge each with the TypeScript rules, on the info it was asked with.
- **An agent answers within its limits**: at most 10,000 transitions for one question (`MAX_TRANSITIONS_TAKEN`), a state entered being one, and 20 seconds on the site. A search fits by doing the work of a whole layer in one state, with a list macro over every candidate, and not one state for each.
- **An agent keeps its context from one question to the next**, so it writes each working field before it reads it.
- An agent's tests import the format by its package, `@tomatonapp/tomaton` (`readAgent`, `chooseAgentAction`), and the example's `test/agent_*.test.ts` show a question asked of one.

## Laying out a frontend

An app's frontend is its own, and the example's is one way to lay it out, not the only one:

```
fe/messages.ts        the five messages with this tomaton's view, info, action and app strings: generated, never edited by hand
fe/view/main.tsx      where it starts: the stylesheets, and the frame put on the page
fe/view/              the frame: the messages taken and said, what a `show` makes it draw and play, the stage, the captions, the sounds
fe/ux/                what asks a person for the action on the stage, offering only what the rules allow
fe/asset/             the pictures and the sounds, imported and built into the script
```

What makes one easy to get right:

- **Plain data and pure functions do the work**, and are tested without a page: what an action was, read from the change between two views; what a view change plays, as a list of movements and sounds in time; what the frontend asks a person, from their info.
- **The view a view change arrives at is drawn at once, and the animation plays over it.** A new `show` ends the one being played at once: its animation is put at its end, its sounds are cut off, and nothing is queued.
- **`shown` is said once a view change has been played to its end**, at once for a view that comes alone, and never for a view change a newer `show` ended. The page counts its time from there, and waits at most 10 seconds for it.
- **A view that comes alone is drawn with no animation and no sound**: a session's first view, a jump, a page just opened.
- **One view change shows one thing.** Where an action leads to several things worth seeing, the tomaton gives the states between them a `showView`, and each is a view change of its own; the frontend makes no view between two it was given.
- **If two views cannot tell what happened, the fix is in the tomaton's view.** A tomaton in which several actors send in one scene shows who sent last; one whose draws matter shows them.
- **An action that is not allowed is shown too**, since the tomaton took it and counted it: the frontend draws what it cost.
- **It asks only while the latest `show` says the person is active, and once the view change to it is over**; never for the audience, at a view that is not the latest, in a session that is over, or while an action is being sent.
- **Where several people send in one scene**, it says whose action it asks for, marks what that person has sent for the scene (`submittedAction`) and lets them send another in its place, and says whom the scene still waits for (`awaitedActors`).
- **It fits a narrow frame**: a phone's width, and less height than the window, since the page's own controls are under it.
- **With `prefers-reduced-motion`**, a view change is a plain fade.

Its tests proceed sessions from seeds and hold, over every view of them, that the actions it offers are exactly those the TypeScript rules allow, and that every action the tomaton applied is told from the two views around it.

## Done when

- `npm run tomaton:validate`, `npm run tomaton-apps:typecheck`, `npm run tomaton-apps:test`, `npm run tomaton-apps:build` and `npm run tomaton-app:validate` on its `dist/` all pass.
- Every session its tests proceed ends, with a result for each actor, and no agent ever sends an action the rules do not allow.
- Each agent that follows a strategy scores clearly higher than the default agent over a series of sessions, and the app's README says the numbers.
- A person takes part in a room to its end in the browser, as each actor, offered only what the rules allow; a room watched from the audience shows its session and asks for nothing; a finished session plays back.
- Its description says how a session goes and how it is scored, and every word its frontend shows is in its app strings.
