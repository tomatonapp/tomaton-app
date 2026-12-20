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

In a folder of your own, `npm install github:tomatonapp/devkit` brings the devkit and the packages it stands on, and their programs. The libraries an app's own frontend and tests import (an animation library, a test runner, React's types) are not among them: whoever writes the app installs those beside the devkit. An app is given by its folder, or by its name when it is kept under `tomaton-apps/` of the folder the command runs in.

| Program | What it does |
|---|---|
| `npx tomaton-validate <folder>/schema/tomaton.json` | checks the tomaton |
| `npx tomaton-app-types <folder> <folder>/fe/messages.ts` | writes the types the frontend is written against, from the tomaton and the app strings |
| `npx tomaton-app-typecheck <app name or folder>` | type-checks the app, with its own `tsconfig.json` |
| `npx tomaton-app-build <app name or folder>` | builds the app and writes it to its `dist/`, checked first |
| `npx tomaton-app-validate <folder>/dist` | checks an app already built |
| `npx tomaton-app-run <app name or folder>` | builds the app and starts the devkit for it at http://localhost:5181/, and builds it again on each change |
| `npx tomaton-start <folder>/schema <actor>...` | starts a session from the command line, each actor `person` or the number of an agent; with `tomaton-continue`, `tomaton-view` and `tomaton-record` it is proceeded and read there |

In the devkit's page, open a room with a person or an agent for each actor, take part in it through the app's own frontend, and play a finished session back. [The devkit's README](https://github.com/tomatonapp/devkit/blob/main/README.md) has its options and its command line.
