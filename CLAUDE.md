# Working on Rotation

Two friends, one album a day each, all of 2027. This page is only what the code doesn't tell you: how to run it, and what went wrong before.

- **This repository is public.** No addresses, real names or anything else about the two of them, also not in commit messages, tests or examples. The test people are Alex and Deandra.
- Small fixes: just do them. Bigger changes to how it looks or works: a picture first, and build after a yes.
- Look at the result on every size, not only at whether the tests pass.

## What it should be

Very creative, very unique, extremely polished: what a small team makes when it works on something it loves for a year or two. An idea is good when only this app could have it, because it's about these two people and their albums. Finish one in every state and on every size before the next.

These are agreed on and drawn. They're also the measure for anything new:

- **Guess the rating** before the other's is shown, but only on an album you've both logged. On one you don't know there's nothing to guess with.
- **Your own words for each rating**, on the bars of how many there are. They stand where the number would.
- **Choosing**: covers to flick through in random order, each one playing. Flat and square like every other cover, no wheel.
- **The album page** knows who made it and where, and what else they've both heard by the same hands or from the same year.
- **A month becomes a poster**, loved albums larger. Twelve make the year. The numbers, the calendar and the rest of the month are under it.
- **Listening**: the song that's playing, a heart and a line for each. With Spotify connected it follows along, without it you tap the song, and the page is the same.
- **Messages**: one conversation, with what's written under logs in it, in the album's colour. Send an album, a song, a log or a photo. On a computer it stays open beside the page.
- **Say it**: fifteen seconds of voice instead of a written review.
- **This or that**: two covers, one tap, and slowly a real order.
- **One album for both** on a Sunday, ratings opened together.
- **Where you haven't been**: a map of genres and years with its empty places.
- **Still?** An old rating, asked again half a year later.
- **Fiona finds one** a month that neither has heard, and keeps score of how often she was right.

## How it hangs together

- React 19 and Vite, no other libraries on the page but Firebase. TypeScript everywhere. No linter: `npm run typecheck`.
- `src/data/store.ts` holds one state. Every action in it goes through `commit`, which shows the change at once and sends what changed to Firestore. Screens read it with `useData()`, not `useStore()`, or they draw again for every message.
- `src/screens` are pages, `src/sheets` popups, `src/components` everything they're made of, `src/data` everything that isn't drawn. `src/cat` is Fiona: she runs outside React and only knows what `components/Cat.tsx` tells her.
- Nothing just disappears. What comes, goes or makes room does it through `components/moves.tsx`: `Moves` for a list, `Settles` for a page. Fiona walks or leaps to where she's going, she's never suddenly somewhere else.
- On a computer every line between two parts can be pulled: `components/Edge.tsx`, and `useSplit` for a page in two. Sizes are kept per device in `data/sizes.ts`. So nothing may count on the menu's width or on half a page: ask `useSize()` or `useSplit`. Every change of size goes through `didStep`, so Ctrl+Z takes it back.
- In the demo on a computer there are panels instead of one page: `data/panels.ts` and `components/Panels.tsx`. A page in one gets its own answer from `useSize()` and `useRoute()`, and scrolls in itself: `toTop()`, never `window.scrollTo`. A panel can have any shape: `usePane()` says which, and `src/panels` has every page for the ones a whole page doesn't fit in. Pulled small it folds into a strip or a rail that still works.
- The four tabs stay loaded behind each other. Entrance animations therefore have to be in `ONCE` in `App.tsx`.
- `functions/` sends pushes and reminders and looks up genres. It imports a few files from `src/data`.
- Comments say why, in plain words. Match how the files are written.

## Running it

```
npm run emulators     # the test database, needs Java 21 on the PATH
npm run dev:test      # the app against it, localhost:5175. A second person: 127.0.0.1:5175
npm run typecheck
npm --prefix functions run build
```

Settings → Demo gives a full year without any database. In the console, `cat.trick('nap')` plays a trick and `cat.age(20)` makes her 20 days old.

## Putting it live

Commit first: the build carries the commit's name, and the usage log goes by it.

```
npm run build && npm run deploy                     # rules, functions and the app
npm run build && npx firebase deploy --only hosting # only the app changed
```

`npm run deploy` writes the real members into `firestore.rules` and the test ones back afterwards. If it stops halfway, run `npm run rules`. Functions go along whenever `functions/` or a file they share changed.

## A computer can have a touch screen

A laptop like that says its main pointer is a finger, also with a mouse on it. Ask whether there's a mouse at all: `hasMouse()` and `byTouch()` in `data/pointer.ts`, and `any-hover` in the styles.

## iPhones, learned the hard way

- Assume the app is on the Home Screen of a phone with iOS 16.4 to 17.4. Test in a WebKit from then, not only the newest: no regex lookbehind, and buttons need `align-items: normal`.
- While a page scrolls no script keeps up. Only the browser can hold something in place (`position: sticky`, `fixed`).
- With the keyboard open the phone slides the whole page, pinned bars included. A page with a field at the bottom scrolls inside a frame: `<Page noTabs foot=…>`. Never move or resize a popup while someone types. Fields are at least 16 px, or the phone zooms in and stays that way: the right side is cut off. Measure it in the browser: one mistake in a `font:` line and it's 15.
- No `backdrop-filter`, and no blur on anything that scrolls. Animate only position and opacity.
- In Low Power Mode pages run at 30 frames a second: go by the clock, never by counting frames.
- Every push has to show something, or iPhones stop delivering them. So whether to send one is decided on the server.
- A push with the same `tag` as one that's still there replaces it. A computer does that without a banner, unless it says `renotify`.
- Apple's search sends an iPhone to the Music app if `media=music` is in it.
