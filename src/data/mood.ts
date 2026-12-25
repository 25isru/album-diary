import type { Mood } from './types';

// How an album felt. Two questions, the ones that explain most of what people hear in music: how loud (left to right) and how
// dark (top to bottom). Every spot has a word, and Fiona has a face for it (src/cat/mood.ts). An album can be up to three.

/** From bright to dark, each from calm to loud. */
export const WORDS = [
  ['Peaceful', 'Warm', 'Happy', 'Giddy', 'Ecstatic'],
  ['Dreamy', 'Tender', 'Playful', 'Cocky', 'Wild'],
  ['Bored', 'Mellow', 'Cool', 'Restless', 'Frantic'],
  ['Lonely', 'Wistful', 'Uneasy', 'Tense', 'Fierce'],
  ['Sad', 'Gloomy', 'Eerie', 'Menacing', 'Angry']
];
export const LAST = WORDS.length - 1;
export const MOST = 3;
/** The least of an album one can be. */
export const LEAST = 0.18;

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Near an edge you're on it: you don't have to aim for the very end. */
export const axis = (v: number) => clamp((v - 0.12) / 0.76, 0, 1) * LAST;
export const wordAt = (x: number, y: number) => WORDS[Math.round(axis(y))][Math.round(axis(x))];

/** The most of it first. */
export const bySize = <T extends Mood>(mood: readonly T[]): T[] => [...mood].sort((a, b) => b.share - a.share);
/** "Cool, menacing, bored". */
export const words = (mood: readonly Mood[]) => [...new Set(bySize(mood).map((m) => wordAt(m.x, m.y)))].map((n, i) => (i ? n.toLowerCase() : n)).join(', ');

const round = (v: number) => Math.round(v * 1000) / 1000;
/** As it's saved. */
export const tidy = (mood: readonly Mood[]): Mood[] => mood.map(({ x, y, share }) => ({ x: round(x), y: round(y), share: round(share) }));

/** What a lot of albums felt like most: the word that comes up most, and where around it. */
export function mostly(moods: readonly Mood[]): Mood | null {
  const sum = new Map<string, { n: number; x: number; y: number }>();
  for (const { x, y, share } of moods) {
    const word = wordAt(x, y);
    const s = sum.get(word) ?? { n: 0, x: 0, y: 0 };
    sum.set(word, { n: s.n + share, x: s.x + x * share, y: s.y + y * share });
  }
  const top = [...sum.values()].sort((a, b) => b.n - a.n)[0];
  return top ? { x: top.x / top.n, y: top.y / top.n, share: 1 } : null;
}
