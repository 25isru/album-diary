# Working on Rotation

@ROTATION.md

That page is what the app is. This one is how to work on it. Both are read at the start of every session: keep them short and true.

## Every time

1. Hold the change against *Rules that don't bend* and *What touches what* before writing any code, and go through *Before you add something* for anything new.
2. Small fixes: just do them. Anything that changes how the app looks or works in a bigger way: propose it with a picture first, and build after a yes. *Open* in ROTATION.md isn't a yes.
3. Look at the result on every size, not only at whether the tests pass.
4. Change ROTATION.md in the same commit when something in it is no longer true. A decision against something goes there too, with the reason, so nobody proposes it again.
5. **This repository is public.** No addresses, real names or anything else about the two of them, also not in commit messages, tests or examples. The test people are Alex and Deandra.

## How it hangs together

- React 19 and Vite, no other libraries on the page but Firebase. TypeScript everywhere. No linter: `npm run typecheck`.
- `src/data/store.ts` holds one state. Every action in it goes through `commit`, which shows the change at once and sends what changed to Firestore. Screens read it with `useData()`, not `useStore()`, or they draw again for every message.
- `src/screens` are pages, `src/sheets` popups, `src/components` everything they're made of, `src/data` everything that isn't drawn. `src/cat` is Fiona: she runs outside React and only knows what `components/Cat.tsx` tells her.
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

## iPhones, learned the hard way

- Assume the app is on the Home Screen of a phone with iOS 16.4 to 17.4. Test in a WebKit from then, not only the newest: no regex lookbehind, and buttons need `align-items: normal`.
- While a page scrolls no script keeps up. Only the browser can hold something in place (`position: sticky`, `fixed`).
- With the keyboard open the phone slides the whole page, pinned bars included. A page with a field at the bottom scrolls inside a frame: `<Page noTabs foot=…>`. Never move or resize a popup while someone types. Fields are at least 16 px, or the phone zooms in.
- No `backdrop-filter`, and no blur on anything that scrolls. Animate only position and opacity.
- In Low Power Mode pages run at 30 frames a second: go by the clock, never by counting frames.
- Every push has to show something, or iPhones stop delivering them. So whether to send one is decided on the server.
- A push with the same `tag` as one that's still there replaces it. A computer does that without a banner, unless it says `renotify`.
- Apple's search sends an iPhone to the Music app if `media=music` is in it.
