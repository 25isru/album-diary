// What you can put on a message: a heart, or Fiona pulling a face (drawn in src/cat/react.ts). Shared with the Cloud Functions.

export const REACTIONS = {
  heart: 'Love',
  laugh: 'Laughing',
  gasp: 'Shocked',
  cry: 'Crying',
  side: 'Side-eye',
  sleep: 'Asleep',
  rage: 'Furious'
} as const;
export type Reaction = keyof typeof REACTIONS;
export const ALL_REACTIONS = Object.keys(REACTIONS) as Reaction[];
export const isReaction = (x: unknown): x is Reaction => typeof x === 'string' && x in REACTIONS;
