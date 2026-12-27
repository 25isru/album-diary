import { useEffect, useRef, useState } from 'react';
import { artFile, artUrl, ensureTone } from '../data/albums';
import { had, largest, sizeOf } from '../data/pictures';
import type { Album } from '../data/types';
import { useStill } from '../router';

interface Props {
  album: Album;
  /** 0 fills its parent (calendar days, grids): then `px` says roughly how wide that is, to ask for the right picture. */
  size?: number;
  px?: number;
  faint?: boolean;
  /** Where on the page it sits, so going back finds it again; "post" is the page's own cover (see vt.ts). */
  slot?: string;
  className?: string;
}

const gone = (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.hidden = true; };

/** Album artwork: the whole square, nothing on it. */
export function Cover({ album, size = 0, px = size || 60, faint = false, slot = 'x', className = '' }: Props) {
  // Its colour is worked out the first time an album is shown.
  useEffect(() => ensureTone(album), [album]);
  const page = slot === 'post';
  // One that was big keeps its picture when there's less room for it.
  const big = useRef(false);
  big.current ||= px >= 200 || page;
  let src = album.art ? artUrl(album, px) : '';
  // A page's own cover opens with the file that was fetched when you pointed at it (vt.ts), even if a smaller one would do.
  if (src && page && sizeOf(src) < 600) src = artFile(album, 600);
  return (
    <span className={`cover${size ? '' : ' fill'}${faint ? ' faint' : ''} ${className}`} style={{ width: size || undefined, height: size || undefined }} aria-hidden="true" data-album={album.id} data-slot={slot}>
      {/* Decoded together with the page, so a cover that's already here never shows up a moment late. */}
      {src && (big.current ? <Big key={album.art} album={album} src={src} /> : <Small key={album.art} album={album} src={src} />)}
    </span>
  );
}

/** Pulled larger, it needs a sharper picture. The one it had stays until that's here. Smaller again, it keeps what it has. */
function Small({ album, src }: { album: Album; src: string }) {
  const [here, setHere] = useState(src);
  return (sizeOf(src) > sizeOf(here) ? [here, src] : [here]).map((s, i) => (
    <img key={s} src={s} alt="" crossOrigin="anonymous" decoding={i ? 'async' : 'sync'} draggable={false} onError={gone}
      onLoad={() => {
        had(album, s);
        if (i) setHere(s);
      }} />
  ));
}

/**
 * A big one, in up to three layers: the largest that's already here, the size a page opens with (the opening animation
 * waits a moment for that, see vt.ts), and the full size, which can wait until the page has stopped moving.
 */
function Big({ album, src }: { album: Album; src: string }) {
  const still = useStill();
  const [first] = useState(() => largest(album) ?? artUrl(album, 60));
  const [born] = useState(() => performance.now());
  const layers = [first];
  const add = (s: string) => sizeOf(s) > sizeOf(layers[layers.length - 1]) && layers.push(s);
  const open = sizeOf(src) > 600 ? artFile(album, 600) : src;
  add(open);
  const opening = layers[layers.length - 1];
  if (still) add(src);
  return layers.map((s, i) => (
    <img
      key={s} src={s} alt="" crossOrigin="anonymous" decoding={i ? 'async' : 'sync'} draggable={false} data-opening={s === opening || undefined} onError={gone}
      onLoad={(e) => {
        had(album, s);
        // One that comes late fades in over the one before it.
        if (i && performance.now() - born > 120) e.currentTarget.animate({ opacity: [0, 1] }, 160);
      }}
    />
  ));
}
