import { fitTitle } from '../data/fit';

/**
 * A title as big as its place allows: `w` by `h`, from `max` down to `min`. What still doesn't fit ends in "…".
 * `one`: rather a single line than a larger size on more of them, down to this size.
 */
export function Title({ text, w, h, max, min = 15, one, lh = 1.06, track = -0.03, as: As = 'span', className = '' }: {
  text: string; w: number; h: number; max: number; min?: number; one?: number; lh?: number; track?: number; as?: 'span' | 'h1' | 'h2'; className?: string;
}) {
  const { size, line } = fitTitle(text, w, h, max, { min, one, lh, track });
  return (
    <As className={`title ${className}`} style={{ fontSize: size, lineHeight: `${line}px`, letterSpacing: `${track}em`, WebkitLineClamp: Math.max(1, Math.floor((h + 1) / line)) }}>
      {text}
    </As>
  );
}
