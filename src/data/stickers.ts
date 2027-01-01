// Fiona as a sticker in Messages (drawn in src/cat/stickers.ts). Shared with the Cloud Functions.

/** What she's doing. In some she has an album: that's the `%`. */
export const STICKERS = {
  hug: 'hugging %',
  push: 'pushing % off the table',
  sleep: 'asleep on %',
  eat: 'eating %',
  shred: 'shredding %',
  show: 'holding up %',
  peek: 'hiding behind %',
  listen: 'listening to %',
  hungry: 'with an empty bowl',
  hi: 'waving',
  laugh: 'laughing',
  cry: 'in tears',
  sulk: 'with her back turned',
  dance: 'dancing',
  run: 'running',
  spook: 'with her fur on end'
} as const;
export type StickerName = keyof typeof STICKERS;
export const ALL_STICKERS = Object.keys(STICKERS) as StickerName[];
export const hasAlbum = (name: StickerName) => STICKERS[name].includes('%');
/** "Fiona hugging Low". One from a newer version of the app is just her. */
export const stickerSays = (name: string, title = 'an album'): string => (name in STICKERS ? `Fiona ${STICKERS[name as StickerName].replace('%', () => title)}` : 'Fiona');
