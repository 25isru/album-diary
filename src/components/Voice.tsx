import { useClip, type Clip } from '../data/voice';
import { PlayIcon } from './Icon';

export const clockOf = (s: number) => `0:${String(Math.floor(s)).padStart(2, '0')}`;

const BAR = 4;
const GAP = 4;
/**
 * What was said, as bars. `full`: how many seconds the whole width stands for. `at`: up to where it's been, the rest is
 * fainter. Every bar is as loud as the loudest moment in it.
 */
export function Wave({ levels, full, at, w, h }: { levels: number[]; full: number; at: number; w: number; h: number }) {
  const n = Math.floor((w + GAP) / (BAR + GAP));
  const per = (full * 20) / n;
  return (
    <span className="wave" aria-hidden="true" style={{ height: h, gap: GAP }}>
      {Array.from({ length: n }, (_, i) => {
        const some = levels.slice(Math.floor(i * per), Math.max(Math.floor(i * per) + 1, Math.floor((i + 1) * per)));
        const loud = some.length ? Math.max(...some) : 0;
        return <i key={i} style={{ width: BAR, transform: `scaleY(${Math.max(BAR / h, loud).toFixed(3)})`, opacity: (i * per) / 20 < at ? 1 : 0.4 }} />;
      })}
    </span>
  );
}

/** Something that was said, to play. */
export function Spoken({ clip, w }: { clip: Clip; w: number }) {
  const { on, at, toggle } = useClip(clip);
  return (
    <button type="button" className="flat clip" aria-label={on ? 'Pause' : 'Play'} onClick={toggle}>
      <PlayIcon size={18} on={on} />
      <Wave levels={clip.levels} full={clip.secs} at={on || at ? at : clip.secs} w={w - 18 - 46 - 32} h={44} />
      <span className="clip-t">{clockOf(on || at ? at : Math.max(1, clip.secs))}</span>
    </button>
  );
}
