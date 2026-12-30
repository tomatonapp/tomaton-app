# An app's frame

An app's frontend runs in one sandboxed frame on the site's page, and talks to the page by a few messages and no other way: five in a sync app, and four in an async one. Several packages share this: `tomaton-app/` makes the frame's page and its policy and generates an app's types for the messages, `session-controller/` is the page's end, the devkit serves the frame on this computer, and each app writes the frame's end. What an app's author must keep to is in [`writing-an-app.md`](writing-an-app.md), "The frontend has two jobs".

## The frame is untrusted

An app's frontend is code nobody reviewed line by line, whoever wrote it, a person or an AI. So:

- It is built, with its UX, into one script, wrapped in one HTML document with its styles, which holds no data. The page and its policy are made together (`framePageAndCspOf` of `@tomatonapp/tomaton-app/frame-page`), since the policy names the page's script.
- The page has one script: the page's own code, which takes WebRTC away (`RTCPeerConnection` and every other global whose name begins `RTC`, `webkitRTC` or `mozRTC` is `undefined` for good), then the app's script. WebRTC sends to any address, and the browsers honour no directive of a policy that refuses it.
- A page asked for with its sound blocked (`isSoundBlocked`), as the site's sandbox asks for it for a person who chose to block an app's sound, also takes away, after WebRTC, every way of making a sound found in Chrome and Firefox under its policy: `AudioContext`, `webkitAudioContext`, `speechSynthesis`, `MediaStreamTrackGenerator`, `MediaSource`, `ManagedMediaSource` and `webkitMediaSource` are `undefined` for good. That frame is told that sound is off (`isSoundOn`) until the page around it is loaded again, so an app that makes its audio only once a `show` says sound is on notices nothing; one that makes it regardless fails there. Off asks an app to be quiet; blocked does not ask.
- It is served from a second address, never the site's own: the site's sandbox Worker, and on this computer the devkit's second port (5182, [`devkit/README.md`](https://github.com/tomatonapp/devkit/blob/main/README.md)). A file an author made is never served under the site's own address.
- It is served under a policy that allows that one script and nothing else: no network, no cookies, no storage, and only the site's page may hold it. The script is allowed by its SHA-256, never as any inline script, so no code runs before the page's own, in the frame or in a frame made in it: a script made at run time (a `<script>` element, a frame made from text with `srcdoc`), a `javascript:` address and a handler written in an attribute (`onclick="…"`) are refused. The policy says `webrtc 'block'` too, for a browser that honours it. Chrome does not know the directive, and logs "Unrecognized Content-Security-Policy directive 'webrtc'." as an error in the console of every frame: the line is expected, and nothing of the app is wrong.
- A page draws it once, with `SessionFrame` of the session controller (`sandbox="allow-scripts" allow="autoplay"`), so what the frame may do is said in one place.
- The frame keeps nothing. What a person's browser keeps between visits is kept in the site's page's local storage.
- The frame is never handed anything but what one actor, or the audience, may see. For a session that is over it may be handed the revealed views, which anyone may see by then; it is told -1 for them, as for the audience.
- There is no background music.

## The five messages of a sync app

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

## The four messages of an async app

| Message | From | Says |
|---|---|---|
| `ready` | frame | as in a sync app, with the same version |
| `config` | site | as in a sync app |
| `show` | site | the view as it is now, numbered (`showNumber`), whose it is (`actorIndex`, -1 for the audience), whether sound is on (`isSoundOn`), how much of the session has passed (`elapsedMilliseconds`) and how long it lasts (`sessionMilliseconds`), and the `result` once it is over |
| `action` | frame | the action the person chose, its value |

- **A `show` comes for each tick whose view differs from the one before**, up to 33 a second, and the frame draws it at once. It carries no view before it: how what is drawn moves from one to the next is the frontend's own. `elapsedMilliseconds` is 0 in the view shown before the first tick.
- **The frame says no `shown`.** The views come by the clock, and nothing waits to be told that one was drawn.
- **An action may be sent at any time while the session goes on**, since there are no active actors. So a `show` says neither who is active, nor an info, nor what was sent.
- The generated types say this: an async app's `MessageToSite` is `ready` or `action`, and a frontend that says `shown` or reads an info does not compile.
