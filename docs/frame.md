# An app's frame

An app's frontend runs in one sandboxed frame on the site's page, and talks to the page by five messages and no other way. Several packages share this: `tomaton-app/` makes the frame's page and its policy and generates an app's types for the messages, `session-controller/` is the page's end, the devkit serves the frame on this computer, and each app writes the frame's end. What an app's author must keep to is in [`writing-an-app.md`](writing-an-app.md), "The frontend has two jobs".

## The frame is untrusted

An app's frontend is code nobody reviewed line by line, whoever wrote it, a person or an AI. So:

- It is built, with its UX, into one script, wrapped in one HTML document (`framePageOf` of `@tomatonapp/tomaton-app/frame-page`), which has no code of its own and no data: the app's script and styles.
- It is served from a second address, never the site's own: the site's sandbox Worker, and on this computer the devkit's second port (5182, [`devkit/README.md`](https://github.com/tomatonapp/devkit/blob/main/README.md)). A file an author made is never served under the site's own address.
- It is served under a policy that allows scripts and nothing else (`FRAME_CSP`: no network, no cookies, no storage, and only the site's page may hold it).
- A page draws it once, with `SessionFrame` of the session controller (`sandbox="allow-scripts" allow="autoplay"`), so what the frame may do is said in one place.
- The frame keeps nothing. What a person's browser keeps between visits is kept in the site's page's local storage.
- The frame is never handed anything but what one actor, or the audience, may see.
- There is no background music.

## The five messages

| Message | From | Says |
|---|---|---|
| `ready` | frame | it can take messages; carries `version: 1` (`MESSAGES_VERSION`) |
| `config` | site | who takes part, each with a name and an icon, and the app strings of the person's locale |
| `show` | site | a view, numbered (`showNumber`), and the view before it when the view change between them is to be played |
| `shown` | frame | the view change of the `show` of that number has been played to its end |
| `action` | frame | the action the person chose, its value, which the site passes on as it is |

- **`shown` is a hint and never a condition**, since the frame runs code nobody reviewed. Only the `shown` of the last `show` sent counts; a frame that never says it is moved on from after 10 seconds; one that says it early only cuts its own view change short. It exists because a pace counted from when a view is sent cuts a long view change short and leaves a short one waiting.
- The page's end of the messages is the session controller's (`src/messenger/`), which says what it does with each ([`session-controller/README.md`](https://github.com/tomatonapp/session-controller/blob/main/README.md)).
- The frame's end is each app's own, written against its generated `fe/messages.ts` (`tomaton-app-types`, which a clone of the devkit runs as `npm run tomaton-app:types`, [`tomaton-app/README.md`](../README.md)). The two ends are written apart, and the devkit's tests check that they say the same.
