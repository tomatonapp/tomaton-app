# Writing a tomaton app

For whoever writes an app: what an app adds to a tomaton, how its files are laid out, what makes a good one, and the commands that check, build and run it.

**Read these two first**, since nothing they say is said again here:

1. [The tomaton's README](https://github.com/tomatonapp/tomaton/blob/main/README.md): what a tomaton is, its definition, its types and their limits, its states, its extractors, its expressions and what they list in their `scope`.
2. [This package's README](../README.md): each file of an app and what it must hold, a whole small app as an example, the functions `random`, `shuffle` and `sum`, the seven extractors with what each is given, and every limit of a file.

This guide is about a **sync** app, whose session goes scene by scene. An **async** one, whose session goes by the clock, has no scenes, no active actors and no info, and ["Writing an async app"](#writing-an-async-app) says how to write it; its files, its words, its pictures and the commands are the same.

## What an app adds to a tomaton

A tomaton alone is a context that its rules change. In an app, several people and agents act on one:

- Whoever acts is an **actor**, known to the rules by an index and nothing else. One go from start to end is a **session**, made of **scenes**: in each, the active actors send their **actions**, and the scene is performed once they all have.
- `init.json` runs once, and prepares the context. It alone is given what was chosen for the session, its **config**. `main.json` runs once for each action.
- **Every extractor of `main.json` answers a question** that whoever runs the session asks:

| Question | Extractor |
|---|---|
| Who may act now? | `activeActors` |
| What does this actor choose from? | `info` |
| What was everyone just shown? | `views`, and `audienceViews` for whoever only watches |
| What was it with nothing hidden, for once the session is over? | `revealedViews`, or `[]` for an app that has none |
| Is it over? | `isOver` |
| What is each actor's score? A whole number, and a higher one is better | `result` |

**A view is for the animation, and the info is for choosing an action.** Everything an actor needs for choosing is in the info, also where a view shows it too. An agent is given the info alone.

**An app has six parts that you write**: the rules, at least one agent, a frontend, its words, its pictures, and a manifest that says how many actors and agents it takes.

## The folder you work in

Its name is the app's id, in lower-case letters and digits joined by dashes:

```
<app id>/
  manifest.json                          the actors it takes, how many agents, its locales
  schema/main.json                       the rules, run for each action
  schema/init.json                       what prepares a session
  schema/initial-context.json            what init.json starts from
  schema/default-config.json             what is chosen for a session until someone chooses
  schema/agents/<n>/agent.json           each agent, by its number from 0
  schema/agents/<n>/init.json            what prepares an actor of that agent
  schema/agents/<n>/initial-context.json what that agent starts from
  schema/agents/<n>/default-config.json  what is chosen for that agent until someone chooses
  metadata/app-icon.png                  its icon, and metadata/agent-icons/<n>.png each agent's
  metadata/images/<name>.png             the pictures of its description
  metadata/<locale directory>/           display-strings.json (its title, each agent's name,
                                         the names of what may be chosen),
                                         app-strings.json (the words its frontend shows),
                                         description.md (how it goes and how it is scored)
  fe/messages.ts                         the types its frontend is written against, generated
  fe/view/main.tsx                       where its frontend starts (or main.ts)
  fe/asset/                              the pictures and sounds its frontend imports
  tsconfig.json                          so that it is type-checked
```

Building it writes the app as it is uploaded: `manifest.json`, `schema/` and `metadata/` as they are, and `fe/` bundled into `frontend/script.js` and `frontend/styles.css`. Anything else you keep in the folder, such as tests and scripts, stays out.

## Writing the rules

[The README](../README.md) says what holds for the rules and the views. This is how to write them so that a session never breaks.

**An action**

- **Nobody refuses an action for being against your rules.** One that is not of the type `Action`, or is past a limit of it, is refused, and a person sends another. Every other one reaches the rules, and they decide what one that is not allowed costs: a point, a scene, or nothing.
- **So give every field of `Action` its limits**, and check in the rules whatever depends on the context, before it is used. `ctx.board[action.place]` with a place outside the list fails, and ends the session for everyone.
- **An action that is not allowed must still move the session on**, since an agent may send the same one for ever. The simplest way is to count every action, allowed or not, and to end at a number of them.
- **Where one actor acts at a time, one state is enough**: empty the views, judge the action, apply it or what it costs, count it, and push the view.

**A scene in which several actors act**

- Their actions are applied one at a time, in an order drawn for the scene, each by a run of `main.json` of its own.
- So keep each choice in the context (`ctx.chosen[actorIndex]`), and act on all of them in the run that finds none missing.
- **Every action of the scene is applied**, also when an earlier one has ended the session or changed who is active. Who is active, and whether it is over, is asked only once the whole scene is performed. Your rules must hold for an action that comes after the end: let the state that performs a scene be reached only while the session is not over, and give an empty `activeActors` once it is.
- **Keep "has not sent" as a value no action can have**, such as -1 where the least is 0, and let no extractor read `action`, since an empty one looks like a real 0.
- A choice that others may not know yet is in no view and no info until everyone has chosen.

**The views**

- One view shows one thing. An action that leads to several things worth seeing pushes a view for each, in order, at most 20 for one viewer.
- **If two views cannot tell what happened between them, add it to `View`**: who sent last, what was drawn, which action was not allowed.
- An action that is only kept, until the others of the scene have sent theirs, pushes nothing.
- **Every view that is pushed is shown**, also one equal to the one before it, which is a pause in which nothing moves. Where that can happen, keep the last one in the context and push a view only when it differs: `ctx.views + [View(…)].filter(view, view != ctx.lastView)`. A view with a count in it that always grows never repeats.
- Keep a view small. A scene's record holds each view of each viewer for each action, and may take 1.9 MB in all, so where many actors act in one scene, push views only when the scene is complete. An app of ten actors then takes about 13 KB a scene.

**What is secret** stays in the context. Push one step with everything in it, and let `views` and `audienceViews` leave out what a viewer may not see ([the README](../README.md), "The views"). Nothing hides a field for you: to keep one from an actor, give a value that says nothing, such as -1 or an empty list.

**If your app hides something, reveal it afterwards.** Let `revealedViews` give each step with every secret in it: once the session is over, anyone may play it back with nothing hidden, and nobody is given it before. Your `View` needs room for every actor's secret at once, and your frontend draws whichever are there, so try it with `?actor=-2` or the devkit's menu, "Everything revealed", once a session is over. If nothing is hidden, or you would rather keep it, give `[]`.

**The expressions** are CEL. What an app uses most: `? :`, `size(list)`, `list.map(x, …)`, `list.filter(x, …)`, `list.all(x, …)`, `list.exists(x, …)`, and `cel.bind(name, value, expression)`, which names a value that is read several times. `/` between two whole numbers rounds towards zero.

- A name bound in an expression, by `cel.bind`, `map` or `filter`, is not listed in its `scope`.
- Do not bind the name `to` in a `next`: it hides the states.

**A `description`** on a field of `Action`, `Info` or `View` is worth writing: it becomes a comment above the field in the types your frontend is written against.

## What may be chosen for a session

One app may run in several ways, such as with a rule that some people add and others do not. Whoever opens a session chooses, in a form drawn from the type `Config` of your `init.json`, and everyone who joins sees what was chosen. [The README](../README.md#what-may-be-chosen-for-a-session) says what a field may be and where its words go.

- **Let a field change how a session goes**, such as how long it is, how much is dealt, or what the audience is shown. What would be another app, with other actions or another stage, is another app.
- **`init.json` copies it into the context**, since nothing else is given it: `ctx.mostStones` from `config.mostStones`. `main.json`, its extractors and its views read it there, as they read everything else. Where a choice only says what to start from, as with the pile of the README's example, nothing need be copied.
- **What an actor must know of it is in the info, and what is to be seen of it in a view.** The frontend is given no config, and neither is an agent: each learns it as everything else.
- **Give defaults that make a good session by themselves**, since most are started with them.
- **Every value is one the rules hold for.** Try a session with each, and with the least and the greatest of a number.
- An app with nothing to choose has a `Config` with no fields, and `{}` as its defaults. That is how to begin: a field is added once two ways are wanted.

**An agent's own config** is for how it acts, such as how far it looks ahead, or how often it takes a risk. Its own `init.json` is given it and copies it into the agent's context. Two actors of one agent may be given different ones, so an agent that is stronger or weaker by a number is one agent with a field, and not two.

## Agents

- **An agent is an actor that acts by itself**, a tomaton too. It is given one actor's info, and gives an action.
- **It may know every rule**, the fixed numbers among them, such as how many scenes a session has. Of the session it knows its info alone.
- Nothing tells it whether an action is allowed: it works that out from its info, as a person does.
- **What is asked of every agent first is an action the rules allow, every time, within its time.** One whose rules fail, or whose action is not of the type, ends the session.
- **Make agent 0 the one that does only that**, and never fails: it is the one to fall back on. Every other agent aims at a higher score.
- **Its `init.json` runs once, before its first question**, with the number of actors and its own config, and no info. What it works out there, such as a table it looks things up in, it need not work out again. It takes of the time of the first question.
- **It keeps its context from one question to the next**, so it writes each working field before it reads it.
- **It has 10,000 states and 3 seconds for a question**, and 500 KB of context. A search fits by working through all candidates in one state, with `map` or `filter`, and not one state for each. The site may be about half as fast as your computer, so stay under 1.5 seconds on yours. Measure the first question a process is asked apart from the rest, since it is the slowest.
- **While a search runs, its context can be ten times what is kept after it.** The limit holds after every state, so measure the largest, and not only what is left at the end.

**How good an agent is is measured, not argued.** It is advice, and no app is held to it:

- Proceed a series of sessions on fixed seeds, the agent against agent 0, with the order of the actors turned from one to the next. A strategy should score higher clearly over a hundred sessions, not five.
- Several agents are several strategies, different in kind: one that takes the most now, one that weighs what an action leaves behind, one that searches.
- The strongest against itself says something of the rules. If the actor at one index scores higher far more often, or looking ahead scores no higher than taking the most now, mend the rules.

## The frontend has two jobs

1. **Play the animation between two views**, given the one before and the one after.
2. **Give the person a way to make an action**, one the rules allow, while they are active, from their info and never from the view.

It has no other. It decides no rule and keeps nothing.

It runs in one sandboxed frame on the page, and talks to the page by five messages and no other way ([`frame.md`](frame.md)), which are four in an async app:

- It listens for messages before it says `ready`, and takes one only from `window.parent`.
- A `show` that comes alone is drawn at once. One that comes with `previousView` has its view change played, which ends when the next `show` arrives. It says `shown` once the view change is over.
- It offers an action while the latest `show` says the person is active, from the `info` that `show` carries, and sends what they chose as `action`.
- Every word it shows is in its app strings. It draws each actor's name and icon, which `config` gives it.
- It has no music, no controls and no description: those are the page's.

What the frame may not do, since a frontend is code nobody reviews line by line:

- No network, no storage and no cookies: no fetch, no external fonts or images, no links out. Emoji and inline SVG are fine.
- No WebRTC.
- Only the one built script runs. A `<script>` made at run time, a frame made from text (`srcdoc`), a `javascript:` address and a handler written in an attribute (`onclick="…"`) do nothing. Add a handler from code: `addEventListener`, or React's `onClick`.
- Pictures and sounds are imported from `fe/asset/` and built into the script, so keep them small: 4 MB for all of it.
- It is handed only what one actor, or the audience, may see, and must not need more.

It is bundled by esbuild, so it may be written with whatever bundles into one script.

### Laying it out

One way, and not the only one:

```
fe/messages.ts        the messages with this app's view, info, action and strings: generated, never edited by hand
fe/view/main.tsx      where it starts: the stylesheets, and the frame put on the page
fe/view/              the messages taken and said, what a `show` makes it draw and play, the stage, the captions, the sounds
fe/ux/                what asks a person for the action, offering only what the rules allow
fe/asset/             the pictures and the sounds
```

What makes one easy to get right:

- **Plain data and pure functions do the work**, and are tested without a page: what an action was, read from the change between two views; what a view change plays, as a list of movements and sounds in time; what a person may choose, from their info.
- **The view a view change arrives at is drawn at once, and the animation plays over it.** A new `show` ends the one being played: its animation is put at its end, its sounds are cut off, and nothing is queued.
- **`shown` is said once a view change has been played to its end**, at once for a view that comes alone, and never for one a newer `show` ended. The page waits at most 10 seconds for it.
- **A view that comes alone is drawn with no animation and no sound**: the first view, a jump, a page just opened.
- **An action that is not allowed is shown too**, with what it cost.
- **It asks only while the latest `show` says the person is active, and once the view change to it is over**; never for the audience, at a view that is not the latest, in a session that is over, or while an action is being sent.
- **Where several people act in one scene**, it marks what the person has sent (`submittedAction`), lets them send another in its place, and says whom the scene still waits for (`awaitedActors`).
- **It fits a narrow frame**: a phone's width, and less height than the window.
- **With `prefers-reduced-motion`**, a view change is a plain fade.
- **The audio is made only once a `show` says sound is on** (`isSoundOn`), never before: a person may block an app's sound, and the frame then has no `AudioContext`.

## Writing an async app

In an async app nobody waits for anybody: every 30 ms, a tick, the rules run once with whatever was sent since the tick before, and everyone is shown their view. [The README](../README.md#an-async-app) has its files, its inputs and its extractors, and [`frame.md`](frame.md) its messages. How to write one:

**The rules run once a tick**

- `actions` has at most one action of each actor, and is often empty, so what moves by itself moves in every run, and not only when somebody acts.
- Each action says whose it is: `actions.filter(sent, sent.actorIndex == a)` is what actor `a` sent in the tick, none or one.
- **What an actor goes on doing is kept in the context**, such as the direction they walk in: an action is given once, at the tick it is taken, and not again at the next.
- Their order is drawn for each tick. Let it decide where two actors want one thing, so that no index comes first each time.
- A tick is short, and there are many: 4,000 in a session of two minutes. Keep the work of one small, and what the context holds from growing.

**Time comes in the input**

- `elapsedMilliseconds` says how much of the session has passed, and `sessionMilliseconds` how long it is. The rules have no other clock, and need no count of ticks in the context.
- Write speeds and waits in milliseconds, and compare them with `elapsedMilliseconds`: keep when a thing happens next (`ctx.jumpsAt`), and let it happen at the first tick that has reached it (`elapsedMilliseconds >= ctx.jumpsAt`).
- The session ends by itself at the tick where `elapsedMilliseconds >= sessionMilliseconds`. `isOver` is for an end before that, and `false` in an app that has none. Let `result` hold at any tick.
- A session may be as short as the shortest your manifest says and as long as the longest, so let the rules read `sessionMilliseconds` where the pace depends on it.

**One view for each viewer**

- A view says how things stand now. The extractors make it of the context, and nothing is pushed onto a list. If the frontend is to show that something happened, such as a catch, keep it in the context for a while, with the time it happened at.
- **The view is what a person and an agent choose from**, since there is no info: it holds everything they need, and nothing they may not see.
- **Give whole numbers.** Positions in a view are sent many times a second, and long decimals take almost four times the room once compressed. Work in small units, such as thousandths of the field, or round in the extractor with `int(…)`.
- Leave out what changes at every tick and is not drawn. A view equal to the one before it is not sent again. How much time has passed comes beside the view, so it need not be in it.
- **What one viewer is shown in one second takes at most 150,000 bytes as JSON**, each actor, the audience and the revealed view by itself. That leaves a view that changes at every tick about 4,300 bytes, and allows a larger one now and then. A tick that would pass it ends the session in failure, and a start that does starts none. So a view that grows as the session goes on, such as a trail or a list of what was caught, is to have an end: keep the newest few.
- `revealedView` gives the session with everything in it, which anyone may choose once the session is over, and nobody before. It is required, so an app that hides nothing gives its audience's view: the expression of `audienceView` again.

**An agent chooses from a view**

- It gives an action each time it is asked, which is several times a second and not at every tick. So where an actor may want to do nothing, **`Action` has a value that says so**, such as a step of 0. The format has no empty action.
- It is given no time. If it is to know how much is left, the view says it.

**The frontend draws the newest view**

- Each `show` is drawn at once. To make a movement smooth, let what is drawn glide towards where the newest view has it, over about the time between two.
- It sends an action whenever the person makes one, also many times a second. Of those sent within one tick, the last is taken.
- The time left is `sessionMilliseconds - elapsedMilliseconds`, of the newest `show`.

## What an app should be

- **Finite.** Every session comes to its end, and gives each actor a score.
- **Complete by itself.** Its description says how it goes and how it is scored, and its frontend shows what is happening and who is ahead.
- **Open to people.** A person can take part to its end, offered only the actions the rules allow.
- **Fair to every index.** Actor 0 may go first, but who is actor 0 is decided by whoever starts the session.
- **Within the time limits**: 3 seconds each for the start of a session, a scene, and an agent's question. The devkit holds an app to them.
- **In the locales of its visitors.** Tomaton, the site, is shown in `en-US`, `en-GB`, `ja-JP`, `fr-FR`, `de-DE` and `id-ID`. An app chooses which it has, and a visitor whose locale it lacks is shown its default. `en-US` and `en-GB` may share one locale directory.

The apps worth making have short rules over a large number of states: rules told in a few lines, and no two sessions alike.

## The commands

An app is made in a clone of [the devkit](https://github.com/tomatonapp/devkit), which brings the packages, the libraries a frontend and tests import, and the commands. [Its README](https://github.com/tomatonapp/devkit/blob/main/README.md) says how to set it up. Your app goes in `tomaton-apps/<app id>/` of the clone, and the examples, [`tomatonapp/example-apps`](https://github.com/tomatonapp/example-apps), in `example-apps/`: in Penguin Floe one actor is active at a time, and in Clover Hour every actor acts in every scene.

Each is run from the clone's folder, and takes an app by its folder, or by its name where the table says so:

| Command | What it does |
|---|---|
| `npm run tomaton:start -- <folder> <actor>...` | checks the manifest and `schema/`, and starts a session in the terminal, each actor `person` or the number of an agent. `tomaton:continue` sends a person's action, `tomaton:view` shows one actor's side, and `tomaton:record` the whole record |
| `npm run tomaton-app:types -- <folder> <folder>/fe/messages.ts` | writes the types the frontend is written against |
| `npm run tomaton-apps:typecheck -- <name or folder>` | type-checks the app, with its own `tsconfig.json` |
| `npm run tomaton-apps:test -- <name>` | runs the app's tests |
| `npm run tomaton-apps:build -- <name or folder>` | checks the app, builds it and writes it to its `dist/` |
| `npm run tomaton-app:validate -- <folder>/dist` | checks an app already built, as an upload does |
| `npm run tomaton-apps:run -- <name or folder>` | builds the app and serves it at http://localhost:5181/, and builds it again on each change |

The terminal's commands have no time limit, so try an app on the devkit's pages too.

## An order of work that finishes

Each step ends with a check, and the next begins once it passes, so that work cut off at any point leaves something that runs.

1. **The idea, in plain words**, before any file: how many actors, the one action, what each actor knows and what is kept from them, when a session ends, and how it is scored.
2. **The rules and agent 0**: `manifest.json`, `main.json`, `init.json`, `initial-context.json`, `default-config.json` and `agents/0/` with its four files. A manifest counts at least one agent, so it is written with the rules.
   - You may write the JSON by hand, or by a script of the app's own that writes it, with long expressions put together from named pieces. The types that several files share are then written once.
   - Check: `npm run tomaton:start -- <folder> 0 0`, a `0` for each actor, takes a session to its end with the result the rules say, with several `--seed`s. Then take one to its end as people, and read each actor's side with `tomaton:view`: nothing kept from an actor is in their views or their info.
3. **The rules once more, in TypeScript**: one module that says, from an actor's info, which actions the rules allow. The frontend offers actions with it, and the tests judge every action sent with it. It reads the info and never the context, so an info that lacks something is found here.
4. **The tests of the rules** ("The tests"), and the type check.
5. **What makes it a whole app**: the title and the agent's name, a description, and the two icons, stand-ins for now.
   - Check: `npm run tomaton-apps:build` needs a frontend too, which may be an empty stage that says `ready` and `shown`.
6. **More agents, where the app has them**, numbered from 1, each with its name and its icon, and `agentCount` raised.
7. **The frontend**, until a person takes part in a room to its end.
8. **The words and the pictures**: `description.md` says how a session goes and how it is scored, simply, and nothing of the agents or the frontend. A second locale is a second locale directory, named in the manifest.
9. **Everything once more**: each command of the table, and in the browser a room with a person as each actor among the agents, a room watched from the audience, and a finished session played back.

## The tests

They are Vitest files in the app's `test/` folder, and proceed sessions from fixed seeds. One rule by itself is tested without a session, with `makeSyncTomaton`, `proceed` and `extract` ([the tomaton's README](https://github.com/tomatonapp/tomaton/blob/main/README.md)). What they hold:

- **Every session ends**, with a score for each actor, for the fewest actors and the most, and with each value that may be chosen.
- **Every action an agent sends is one the rules allow**, by the rules in TypeScript, on the info it was asked with.
- **The same action sent again and again still ends the session**, for each action where they are few.
- **Nonsense does not break it**: every kind of action within the limits of `Action`, sent by every actor at every point, also after an action that ended the session, and the rules never fail.
- **What is kept from an actor is in none of their views and not in their info**, and in none of the audience's.
- **No action shows a viewer more than 20 views**, counted over whole sessions.
- **The actions the frontend offers are exactly those the rules allow**, over every info of those sessions, and what happened is told from the two views around it.
- **`fe/messages.ts` is what the command writes**, and so is `schema/` where a script writes it.

| Entry | What a test does with it |
|---|---|
| `@tomatonapp/devkit/session-in-database`, with `@tomatonapp/session-service` | proceeds a session as the devkit does (`openSessionInDatabase`, `proceedSession`), in a database kept in memory (`openSessionDatabase` and `IN_MEMORY` of `@tomatonapp/session-service/node`), and gives a finished session as one viewer is shown it (`liveSessionOfFinishedRecord`), for the frontend's tests |
| `@tomatonapp/tomaton-app`, its `/directory` and its `/build` | checks the app (`validateApp`, `readAppDirectory`), builds it (`buildApp`), and gives the generated types (`readFrontendTypes`) |
| `@tomatonapp/devkit/description` | reads a description as the page draws it (`descriptionTreeOf`) |

## Done when

- The type check, the tests, the build, and the check of what was built all pass.
- Every session its tests proceed ends, and no agent sends an action the rules do not allow.
- A person takes part in a room to its end in the browser, as each actor, offered only what the rules allow; a room watched from the audience shows its session and asks for nothing; a finished session plays back.
- Its description says how a session goes and how it is scored, and every word its frontend shows is in its app strings.
