import type { KeyboardEvent } from 'react';
import { WORDS } from '../data/mood';
import { todayKey } from '../data/store';
import { MoodFace } from './Mood';

const ACROSS = WORDS[0].length;
/** The middle of a word on the map, one way or the other. */
const at = (i: number) => 0.12 + (i / (ACROSS - 1)) * 0.76;

/** Fiona's face for every word, where it is on the map, with how many albums felt like it. */
export function MoodPick({ counts, onPick, h }: { counts: Map<string, number>; onPick: (word: string) => void; h: number }) {
  // The arrows go to the nearest one where they point, over the ones there's nothing for.
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!way) return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...e.currentTarget.querySelectorAll('button')];
    const from = all.indexOf(document.activeElement as HTMLButtonElement);
    let best = Infinity;
    let to: HTMLButtonElement | undefined;
    all.forEach((b, i) => {
      const dx = (i % ACROSS) - (from % ACROSS);
      const dy = Math.floor(i / ACROSS) - Math.floor(from / ACROSS);
      const ahead = dx * way[0] + dy * way[1];
      const far = ahead + 2 * Math.abs(dx * way[1] + dy * way[0]);
      if (!b.disabled && ahead > 0 && far < best) [best, to] = [far, b];
    });
    to?.focus();
  };
  return (
    <div className="mood-pick" onKeyDown={arrows}>
      {WORDS.flatMap((row, y) => row.map((word, x) => {
        const n = counts.get(word) ?? 0;
        return (
          <button key={word} type="button" disabled={!n} aria-label={`${word}, ${n} album${n === 1 ? '' : 's'}`} onClick={() => onPick(word)}>
            <MoodFace mood={[{ x: at(x), y: at(y), share: 1 }]} h={h} day={todayKey()} />
            <b>{word}</b><span>{n || ''}</span>
          </button>
        );
      }))}
    </div>
  );
}
