import type { CSSProperties } from 'react';
import type { Album, Shape } from '../data/types';
import { morphName } from '../vt';

const SHAPES: Record<Shape, CSSProperties> = {
  circle: { left: '22%', top: '22%', width: '56%', height: '56%', borderRadius: '50%' },
  bar: { left: 0, top: '62%', width: '100%', height: '16%' },
  arch: { left: '15%', top: '40%', width: '70%', height: '70%', borderRadius: '50% 50% 0 0' },
  inset: { left: '22%', top: '22%', width: '56%', height: '56%', borderRadius: 3 },
  half: { left: '50%', top: 0, width: '50%', height: '100%' },
  dot: { left: '56%', top: '14%', width: '30%', height: '30%', borderRadius: '50%' },
  stripes: { left: 0, top: '30%', width: '100%', height: '40%' },
  ring: { left: '18%', top: '18%', width: '64%', height: '64%', borderRadius: '50%' },
  diag: { left: '-20%', top: '45%', width: '140%', height: '22%', transform: 'rotate(-35deg)' }
};

function Art({ album, sheen }: { album: Album; sheen: boolean }) {
  const { fg, shape } = album.cover;
  const s: CSSProperties = { ...SHAPES[shape], background: fg };
  if (shape === 'stripes') s.background = `repeating-linear-gradient(180deg, ${fg} 0 18%, transparent 18% 36%)`;
  if (shape === 'ring') {
    s.background = 'transparent';
    s.border = `max(3px, 9cqw) solid ${fg}`;
    s.boxSizing = 'border-box';
  }
  return (
    <>
      <i style={s} />
      {sheen && <i className="sheen" />}
    </>
  );
}

interface Props {
  album: Album;
  size: number;
  radius?: number;
  glow?: boolean;
  opacity?: number;
  /** Log id, so this cover can morph into the same log's cover on the next screen. */
  morph?: string;
  /** Where on the page this cover sits, when the same log can show up twice. */
  slot?: string;
}

/** Placeholder cover art built from the album's colours, with an optional soft glow below. */
export function Cover({ album, size, radius, glow = false, opacity, morph, slot = 'x' }: Props) {
  const vt = morphName(morph, slot);
  // size 0 = fill the parent (used by calendar squares)
  const dim = size || '100%';
  const r = radius ?? (size >= 64 ? 12 : 8);
  const style = { width: dim, height: dim, borderRadius: r, background: album.cover.bg, containerType: 'inline-size', opacity, viewTransitionName: vt } as CSSProperties;
  if (!glow) {
    return (
      <span className="cover" style={style} aria-hidden="true" data-cover={morph} data-slot={slot}>
        <Art album={album} sheen={size >= 64} />
      </span>
    );
  }
  return (
    <span className="cover-glow" style={{ width: size, height: size, viewTransitionName: vt } as CSSProperties} aria-hidden="true" data-cover={morph} data-slot={slot}>
      <span className="blur cover" style={{ borderRadius: r + 4, background: album.cover.bg, containerType: 'inline-size' }}>
        <Art album={album} sheen={false} />
      </span>
      <span className="cover" style={{ borderRadius: r, background: album.cover.bg, containerType: 'inline-size' }}>
        <Art album={album} sheen />
      </span>
    </span>
  );
}

/** Two cover colours, for coloured glows behind cards. */
export function glowColors(album: Album): [string, string] {
  return [album.cover.bg, album.cover.fg];
}
