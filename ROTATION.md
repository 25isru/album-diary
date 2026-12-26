# Rotation

Two friends, one album a day each, all of 2027. You log what you heard, rate it, write something if you feel like it, and see what the other one listened to. That's the app.

This is what it's for, what never bends, how it looks, everything it can do, and **what touches what**. Read it before changing anything. If a change makes something here untrue, fix it here in the same commit. The two of them decide what it says; it records their decisions, it doesn't replace them.

1. [What it's for](#what-its-for)
2. [Rules that don't bend](#rules-that-dont-bend)
3. [How it looks and talks](#how-it-looks-and-talks)
4. [Fiona](#fiona)
5. [What there is](#what-there-is)
6. [What touches what](#what-touches-what)
7. [Before you add something](#before-you-add-something)
8. [Tried or turned down](#tried-or-turned-down)
9. [Open](#open)

## What it's for

- **Keeping it up for a year.** Every day is the same small thing: pick an album, listen, log it, see what the other one thought. The daily part takes seconds and is never in the way of anything else.
- **Two people.** Not a network. Nothing is public, there will never be a third, and it may be as personal as they like.
- **A real tool.** It should feel like a passion project a small team has worked on for a year: big and rich, and every part of it finished. Not a page with features on it.
- **Something to look back at.** The year is the point. What's logged in January should be worth finding in December.

## Rules that don't bend

1. **A rating is a spoiler.** The other's stars, review, favourite track and moods are hidden until you tap, or until you've logged that album yourself. Nothing else may give them away: no push, no order in a list, no number, nothing Fiona does or is given. Comments are the exception: both of you can always read and write them. It goes for the reserve too: the other sees what's in it, not what you gave it.
2. **One album a day, on any day.** Today, one you missed, one that's coming. A log always has a rating. An album on a day without one is a plan. There is no separate thing called scheduling. A second album goes on a day you missed, or in the reserve: up to five, heard and rated, for days you can't.
3. **It doesn't punish and it doesn't boss you around.** Miss a day and the square stays empty, the run starts over, Fiona gets hungry. No points, nothing earned is ever taken back, and the app suggests but never tells you what to do.
4. **You decide what reaches you.** Every kind of push has a switch of its own in Settings.
5. **Everything can be taken back.** It has Undo, or the same tap undoes it, or it asks first. Nothing is logged, sent or used up by itself.
6. **Nothing gets lost.** What you do is saved on the device first and sent when there's a connection. Live data is never deleted without a clear yes.
7. **The year has edges.** Before 1 January nothing about Fiona's year shows, and no reminder asks for an album. After 31 December nothing asks for one any more, and everything stays to look at.
8. **The same app on a phone and a computer.** Nothing you can do is only on one of them. What there's room for may differ.
9. **Fast and still.** It opens on what was there last. Nothing blinks, jumps, loads twice or moves under your finger.
10. **Obvious.** What you can do is there to see. If it needs explaining, it isn't finished.
11. **Private.** Only two Google accounts get in, and the database checks that, not just the app. This repository is public: no addresses, no real names, nothing personal in it. How the app gets used is only kept after a yes: what's pressed and searched for, how fast it is, what fails. Never a rating, a review, a comment, a note or a sign.

## How it looks and talks

The direction is called **Bold**. One rule carries it: *one album is a block in its own colour; many albums are only their covers, on black.*

- **Ground** black (`#0b0b0c`). No cards, no boxes around things, no gradients, no glow, no see-through bars.
- **An album's colour** is the one that stands out on its cover, raw, never evened out (`data/tone.ts`). On it everything is black or white.
- **Covers** are square, whole and uncovered, edge to edge where they can be.
- **Amber** `#ffb52e` is you, today, or what's chosen, selected text too (on an album's colour that swaps its two colours). **Red** `#e8341c` means new. **Grey** `#1f1f22` is for fields, and for somebody with nothing to show yet. No other colours.
- **Type:** Bricolage Grotesque 700 for titles, as large as their place allows (`data/fit.ts`). Inter for the rest. 4 px corners on buttons and fields.
- **Bars** are one row, the same height on every page, and stay put. Buttons and headings never wrap. Nothing is cut off, nothing stands lopsided, no holes in a layout.
- **Movement** says where something came from: a cover grows into its page. It moves only position and opacity.
- **Stats** pack themselves: every one says which sizes it can take, the most interesting comes first, and one without enough to say stays away. Comparing the two of you is *one* of them, never the theme.

**Words.** Only what a real app would say. No explaining, no cheering, no jokes in the interface. Say what happened: "Moved to 9 January". Call a thing the same everywhere: *log*, *Listen later*, *Coming up*, *No day yet*, *Reserve*, *pick*, *sign*, *Fiona*. Titles in messages go through `shortTitle`.

## Fiona

An amber cat, drawn by a shaky hand, who lives in the app. The two of them named her. She isn't decoration: she's the thing they share, because she only does well if both of them log.

- **Born 1 January 2027**, and grows up with the year. She changes fast at first, slower later.
- **Never in the way.** Nothing of hers goes into a page's layout, and what she plays with stays near her. She stands on covers and along the bottom, not on words, buttons or charts, gets up onto a message instead of sitting behind it, and lets every tap through that was meant for something behind her. Her things leave when she's done with them.
- **She changes nothing.** She plays with copies. Only her clothes and the signs are saved, everything else about her follows from the logs, so she's the same on both phones and can't get lost.
- **She never costs you anything.** She may be hungry, sulk or leave, and she always comes back. Nobody is rewarded for starving her, and nobody has to do something in the app just to feed a trick.
- **She stays a little off:** a torn ear, a crooked mouth, a real cat's body. No cute captions, no speech bubbles, no costume. Don't tidy her up.
- **A secret** has to look meant, never like something broke. There are 16. Don't tell the two of them which ones they haven't found (`SECRETS` in `data/unlocks.ts`).
- **She can be switched off.** Then she isn't there, and neither are her button, her reminders and her pushes. Her face stays where moods are set and shown: there it's a sign, not a cat.

## What there is

Paths are in `src/`.

**Every day**

| | What it does | Where |
|---|---|---|
| Today | Your album, or the question. The other's log of today, and until there is one, on a wide screen, the last one they had. The month below. Countdown before the year, "That was 2027" after it | `screens/Today` |
| Log popup | Stars in halves, review, favourite track, up to three moods, listened before, any free day. Without stars it becomes a plan. Key `L` | `sheets/LogSheet` |
| Reserve | Five places for albums you've heard and rated but not given a day. In under the calendar in the log popup, out again from Today, the log popup or Listen later, on the day you need one: then it's a log like any other, and its page says when you heard it. During the year only | `sheets/LogSheet`, `screens/Later`, `data/store` |
| Finding an album | Apple first, MusicBrainz for what Apple lacks. Before you type: the reserve, picks, what you saved, what the other has heard and you haven't | `components/AlbumPicker`, `data/albums`, `data/musicbrainz` |
| Moods | Drag her face over a map of 25 words, calm to loud and bright to dark. Fiona pulls that face herself when you set it, when you log it, and about once a minute until your next album. Only for your own | `components/Mood`, `data/mood` |
| Calendar, month, year | Tap a day to open or fill it, drag an album to move or swap it | `components/Month`, `screens/Month`, `screens/Year` |

**The two of you**

| | What it does | Where |
|---|---|---|
| Feed | Every log, newest first; both, one, or the other | `screens/Feed` |
| A log | All of it, hearts, and comments of one line | `screens/Post`, `components/Log` |
| Picks | Send an album with a note. It waits on top of Listen later until it's saved, logged or passed on. Once it's logged, the push, the bell, the feed and the log say whose pick it was, and the note starts the comments | `sheets/Sheets`, `screens/Later`, `data/picks` |
| Bell | Logs, picks, hearts and comments from the other. What you've had open in the app isn't new any more. The number on the app's icon is what's new in it | `data/inbox`, `data/front` |
| Signs | One each for every seven dinners in a row, 60 characters. Fiona carries it over and shows it | `screens/Signs`, `data/signs` |

**Albums**

| | What it does | Where |
|---|---|---|
| Album | Play, lyrics, save, send, log. What each of you thought. How long it is, and its tracks with 30 seconds of each | `screens/Album` |
| Artist | What you've logged of theirs, and what's left | `screens/Artist` |
| Library | Yours, the other's, or both; by decade, genre, rating and mood; six ways to sort | `screens/Library`, `components/MoodPick` |
| Listen later | Coming up by day (rated ones too), the reserve, the rest without a day, drag between them, pick for me. The other's too, with your picks they haven't got to and their reserve: to look at and save from, not to change | `screens/Later`, `screens/TheirLater`, `components/LaterParts` |
| Play and lyrics | Opens the music app you chose, Genius for the words | `components/PlayLink`, `data/lyrics` |

**Looking back**

| | What it does | Where |
|---|---|---|
| Stats | Numbers, genres, ratings, moods, artists, decades, best month, where you disagree, picks that got heard, and more | `screens/Stats`, `data/stats`, `components/pieces` |
| Favourite tracks | All of them by month, 30 seconds of each, or one after the other. Opens from Stats | `screens/Tracks`, `components/FavRow`, `data/player` |

**Fiona**

| | What it does | Where |
|---|---|---|
| Herself | About seventy tricks, more as she grows. Stopped in the middle of a sign, dinner, something new or leaving, she goes on from there. Key `C` | `cat/`, `components/Cat` |
| Dinner | Your album is one half of the bowl, the other's is the other. One missing: hungry. Three days with nothing from anyone: she leaves, and is back once you've both logged | `data/dinner`, `cat/meals` |
| Her things | 40 to earn by what you listen to, together. One wardrobe, whoever dressed her last | `data/unlocks`, `data/hoard` |
| Her page | Her room, her dinners, what's next, what she has, the wall of signs | `screens/Fiona` |

**Around it**

| | What it does | Where |
|---|---|---|
| Pushes | See the table below. Not while you have the app in front of you | `functions/src` |
| Reminders | Morning: today's plan, or the question. Evening: only if you haven't logged | `data/reminders` |
| Settings | Your name, each push, reminder times, where to play, Fiona, usage, demo | `screens/Settings` |
| Works like an app | On the Home Screen, opens at once, works without a connection, updates itself | `public/sw.js`, `data/saved` |
| Demo | A whole made-up year with a slider for the day, as either of you. Nothing in it is saved | `data/demo`, `data/demoData` |
| Usage log | Taps, searches, speed and errors, for whoever said yes | `data/usage`, `scripts/usage.mjs` |
| Backups | The database, daily, kept for 98 days | Firestore |

## What touches what

### What happens when somebody does something

| | The other gets | Its switch | Bell | Take it back | Fiona |
|---|---|---|---|---|---|
| **Logs an album** | "Alex logged Blue", or "Alex logged your pick Blue", and "For Fri 8 January" if it isn't today | When … logs | yes | Undo | their half of dinner; counts towards her things; may be a secret |
| **Changes a log** | nothing | | keeps its place | Undo | the half changes |
| **Deletes a log** | nothing | | goes | asks, then Undo | worked out again, as if it never was |
| **Likes a log** | "Alex liked Blue", once | Likes and comments | yes | tap again | notices |
| **Comments** | "Alex commented on Blue" and the comment | Likes and comments | yes | delete, then Undo | |
| **Sends a pick** | "Alex picked Blue" and the note | Picks from … | yes | Undo | counts, once it's listened to |
| **Puts one in reserve** | nothing; it's on the list they can look at, the rating hidden. Using it is logging | | no | Undo | feeds her on the day it's used |
| **Saves or plans** | nothing; it's on the list they can look at, and plans show faintly in their calendar | | no | Undo | may drag a saved one out |
| **Shows a rating** | nothing, ever | | | stays shown | |
| **Gives a sign** | "Fiona has something for you", never the words | Signs from … | no: a red dot on Fiona | asks first | carries it |
| **Dresses her** | nothing | | no | tap again | wears it on both phones |
| **Hasn't logged by evening** | a reminder to *yourself*: the plan, or "Fiona hasn’t eaten" | Evening reminder | | | |

### What everything has to get along with

- **Pushes.** One switch per kind of thing, in five places: `Settings` in `data/types`, `defaultSettings` in `data/store`, `people()` in `functions/src/push`, the function itself, and a row in `screens/Settings`. Short, no artist, never a rating or a mood. Send it `once()`. Decide where a tap leads (`#/notifications`, `#/today`).
- **The bell** is worked out in `data/inbox`, shared with the server so the number on the icon is right. A page about one log or album says `useSaw`, and then what's under the bell about it counts as seen, while the app is in front of you. Signs aren't in it on purpose: Fiona brings those.
- **The spoiler.** `isHidden` in `data/store`, `v.hidden` in `components/Log`. Stats, moods in Library and Favourite tracks only count `seen` logs, and don't say how many are left out. A hidden rating goes last in every order. A block whose rating is shown keeps its size.
- **Was it a pick?** Only `pickOf` in `data/picks` says so: sent to whoever logged it, before they did. A pick that's passed on is just gone from the list, without a word.
- **Undo.** Take `undoPoint()` *before* the action and hand it to `toast`. It covers logs, comments, picks, Listen later and the reserve. It doesn't cover signs or Settings.
- **The date.** Always `todayKey()`, `now()` and `nowStamp()`, never `new Date()`: the demo has a day of its own. Days count from when you joined (`startDay`). Check 31 December to 1 January at both ends, and midnight with the app open.
- **Before there are two.** Until the other has signed in there's nobody to name (`friendJoined`, `friendName`). Then there are the first days, when there's nearly nothing.
- **The demo.** Has to have the new thing in it, all through the year and for both of you (`data/demoData`). Nothing may be written there. `state.me` is who you are in it, `account()` who's signed in.
- **What's saved.** The type, the defaults for older documents (`DEFAULTS` in `data/store`), older copies on the device (`data/saved`), `firestore.rules` (each writes only their own; the other may like, answer a pick, or say a sign got there). Both can read all of it.
- **What the server shares.** `dates`, `titles`, `types`, `inbox`, `picks`, `reminders`, `dinner`, `genreLookup` and `musicbrainz` run there too. Changed one? Deploy the functions as well.
- **Fiona.** `components/Cat` tells her what's going on. New rows of covers and bars are places to stand, new popups are something to climb on, new buttons at the bottom something not to cover.
- **Stats and Library.** Something you can say about an album is something to count and to narrow down by. A stat opens the Library or the month it's about.
- **Usage.** Pages, popups and presses are kept by themselves. Anything else worth knowing gets `used()`, and new features a line in `PARTS` in `scripts/usage.mjs`.
- **Screens.** 320, 390, 820, 1180, 1279 × 718 and 1920 wide. Empty, loading, no connection, failed. Hover, focus, touch, keyboard, reduced motion. Fields on a phone with the keyboard up.

### If you change this, look there too

| Change | Also |
|---|---|
| What a log holds | type, defaults, rules (`validLog`), log popup, `Said`, Post, `Heard` on the album page, the heights in Feed (`roomy`), Today, stats, the filters in Library, demo, usage, the spoiler |
| What you can do with an album | album page, rows in the pickers, Listen later, artist page, Fiona's hands |
| How albums are found or told apart | search, artist page, `nameKey`, genres on the server, her things and secrets, which go by genre, year and name |
| What the reserve does | `RESERVE` stands where a day would in the log popup; `saveLog` takes the album out and keeps the day as `heard`; `asLog` for whatever shows a rating; Today, Listen later, album and artist page, search, the demo |
| Which days count | `dates`, `store` (streaks, missed days), `dinner`, `unlocks`, `reminders`, calendar, day picker, Coming up |
| Which logs count in a year | `counting` in `data/stats`: Stats and Favourite tracks |
| A page | `App`, `router` (which tab it belongs to), where Back goes, the bar, the opening animation, whether Fiona lives there |
| A popup | `Sheet` in `data/store`, `sheets/Sheets`, Back and swiping, Escape, Ctrl+Enter, asking before it throws something away |
| A colour or size | `styles.css` on top, `data/tone`, stats, Fiona's page |
| A genre's name | her things (`data/unlocks`), Library, stats |

## Before you add something

1. **Does it belong?** Which line under *What it's for* does it serve? What's the smallest version that's already good? Something big: propose it, with a picture, before building.
2. **Does it bend a rule?** Go through all eleven. The first one is the easiest to break by accident.
3. **Does the other one notice?** Then: a push with its own switch, the bell or a reason why not, and what it gives away.
4. **Can it be taken back?**
5. **Where else should it turn up?** Stats, Library, album page, search, the calendar, Fiona, the demo.
6. **What does it do** before the year, on the first day, after the year, with nobody else there, without a connection?
7. **Is it one thing with what's there?** The same words, the same place on every size, nothing twice.
8. **Go down the lists above**, then try it on every size, in the demo and with two people.
9. **Write it down here.** A row in *What there is*, a row in the table if the other one notices.

## Tried or turned down

- **Looks:** glow, glass and gradients; cards; a calm flat version ("too boring"); themes like vinyl or crates ("doing too much"); stats as coloured stripes; one lone coloured row; evened-out colours; stats tidied into fixed places.
- **Texts that explain** how the app works.
- **Scheduling as its own thing.** It's logging, for another day.
- **Several albums on one day.** The second goes in the reserve.
- **A secret reserve.** It was, for a day. Everything else is open between the two of you, only ratings aren't.
- **A row in the track list** for how many and how long. It looked like a track without a name. It's under the artist.
- **The other's picks as a block on Today.** They're under the bell and on top of Listen later.
- **Apple's genres.** "Alternative" says nothing. They come from MusicBrainz.
- **Lyrics in the app**, on a page or in Fiona's paws. Not ours to show, and it felt forced. The link to Genius stays.
- **Having to do something for her tricks**, like choosing a favourite line.
- **A moth all over the app.** Too much. Now it's slow and stays by her.
- **Fiona as** a masked burglar, or with a jointed tail and almond eyes. The paper cutout was liked, the pen drawing more.

## Open

**Proposed, not decided. Don't build without a yes.**

- **Album length** in Listen later, which also makes the hours in Stats real (now guessed from the number of tracks). The album page has it.
- **Listening mode:** the tracks open while you listen, a heart and a note for each. After January.
- **An ending** for the year, more than "That was 2027".
- **Fiona off the words:** she still stands over text more than rule and drawing allow, most of all on Stats and Listen later.
