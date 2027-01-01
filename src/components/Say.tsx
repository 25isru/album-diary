import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { usePanel } from '../data/inPanel';
import { useSize } from '../data/media';
import { album } from '../data/albums';
import { attachPhoto, focusSay, photoIn, setDraft, useDraft } from '../data/draft';
import { keyboardHeight, swapKeyboard, typesOnScreen } from '../data/keyboard';
import { useTracks } from '../data/music';
import { TEXT_MAX, photoUrl, reword, say, useData, userName, type Attach } from '../data/store';
import { searchSongs, type Song } from '../data/songs';
import { ALL_STICKERS, hasAlbum, type StickerName } from '../data/stickers';
import { albumOf, gist, lastAlbums, timeline, type Line } from '../data/talk';
import { AMBER, toneVars } from '../data/tone';
import type { Album, State } from '../data/types';
import { sayTyping } from '../data/typing';
import { AlbumRow, byLine, Field, useAlbumSearch } from './AlbumPicker';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { Around, calm, EASE, lands, leave, move, Moves, takesOff, useLeaving } from './moves';
import { STUCK } from './Said';
import { Title } from './Title';
import { useCloses } from './Sheet';
import { HerFace, Sticker, throwIt } from './Sticker';
import { PlayButton } from './Tracks';
import { Bone, BoneRow, Empty, IconButton, Stars } from './ui';
import { flyTo } from './useDragSwap';

// Writing a message, and choosing what goes with it: a whole album, one of its songs, your log of it, or a photo. Or sending
// a sticker of Fiona instead.

/** What you've had in your hands lately, both of you: the newest first. */
function lately(s: State): string[] {
  const at = [
    ...s.logs.map((l) => [l.createdAt, l.albumId]), ...s.recs.map((r) => [r.createdAt, r.albumId]),
    ...s.later.filter((i) => i.userId === s.me).map((i) => [i.addedAt, i.albumId])
  ].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  return [...new Set(at.map((x) => x[1]))].slice(0, 49);
}

/** Between the tiles. */
const GAP = 4;
/** How large the cover is on top of what you choose from. */
const TOP = 124;
const coverIn = (e: { currentTarget: Element }) => {
  const at = e.currentTarget;
  return at.matches('.cover') ? at : at.querySelector('.cover') ?? at.closest('.row, .dm-over')?.querySelector('.cover');
};
const choose = (albumId: string, e?: { currentTarget: Element }) => {
  if (e) takesOff(coverIn(e), TOP);
  setDraft({ pick: 'album', of: albumId });
};
/** It goes with what you're writing. You're back in the field for the words. */
function take(attach: Attach, e?: { currentTarget: Element }) {
  if (e) takesOff(coverIn(e), TOP);
  setDraft({ attach, pick: undefined, of: undefined });
  focusSay();
}

/** Under the field, in the place of the keyboard. `swapped`: the other one was there just before. */
function Tray({ h, swapped }: { h: number; swapped: boolean }) {
  const { state } = useData();
  const albums = useMemo(() => lately(state), [state.logs, state.recs, state.later]);
  const [fades] = useState(swapped);
  return (
    <div className={`dm-tray scrolls${fades ? ' fades' : ''}`} style={{ height: h }}>
      <button type="button" className="field" onClick={() => setDraft({ pick: 'find' })}><Icon name="search" size={20} stroke={2.1} /><span>Any album or song</span></button>
      <div className="dm-tiles">
        <label className="dm-photo-tile"><Icon name="photo" size={26} stroke={1.9} /><b>Photo</b><input type="file" accept="image/*" aria-label="Photo" onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void attachPhoto(file);
        }} /></label>
        {albums.map((id) => <button key={id} type="button" className="flat" aria-label={album(id).title} onClick={(e) => choose(id, e)}><Cover album={album(id)} px={90} /></button>)}
      </div>
    </div>
  );
}

/** Her stickers, in the same place. On top, which album she gets. One tap sends one. */
function Stickers({ h, swapped, re, onSend }: { h: number; swapped: boolean; re?: Line; onSend: (name: StickerName, albumId?: string) => void }) {
  const { state } = useData();
  const { hers } = useDraft();
  const box = useRef<HTMLDivElement>(null);
  const [fades] = useState(swapped);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const look = () => setW(box.current!.clientWidth - 32);
    look();
    const watch = new ResizeObserver(look);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  // As it was when you opened it: they don't change places while you're choosing. What you're answering goes first.
  const [covers, setCovers] = useState(() => [...new Set([re && albumOf(state, re), ...lastAlbums(state)].filter((x) => x !== undefined))].slice(0, 30));
  const across = w > 560 ? Math.floor((w + GAP) / (116 + GAP)) : w < 300 ? 3 : 4;
  const fits = across * 2 - 1;
  const on = hers ?? covers[0];
  if (hers && !covers.slice(0, fits).includes(hers)) setCovers([hers, ...covers.filter((x) => x !== hers)]);
  // One you looked for comes from where you found it.
  useLayoutEffect(() => {
    const g = lands();
    if (g) flyTo(g, box.current!.querySelector('.dm-hers [aria-pressed="true"] .cover'));
  }, [hers]);
  const size = Math.floor((w - GAP * (across - 1)) / across);
  return (
    <div ref={box} className={`dm-tray hers scrolls${fades ? ' fades' : ''}`} style={{ height: h, '--n': across } as CSSProperties}>
      {w > 0 && (
        <>
          <Moves className="dm-hers" of={covers.slice(0, fits).join()}>
            {covers.slice(0, fits).map((id) => <button key={id} type="button" className="flat" aria-label={album(id).title} title={album(id).title} aria-pressed={id === on} onClick={() => setDraft({ hers: id })}><Cover album={album(id)} px={48} /></button>)}
            <button key="any" type="button" className="dm-hers-any" aria-label="Any album" title="Any album" onClick={() => setDraft({ pick: 'fiona-find' })}><Icon name="search" size={20} stroke={2.2} /></button>
          </Moves>
          <div className="dm-stick-tiles">
            {ALL_STICKERS.filter((x) => on || !hasAlbum(x)).map((name) => {
              const albumId = hasAlbum(name) ? on : undefined;
              return (
                <button key={name} type="button" className="dm-stick" onClick={(e) => {
                  throwIt(e.currentTarget.querySelector('canvas'), name, albumId, STUCK);
                  onSend(name, albumId);
                }}><Sticker name={name} albumId={albumId} w={size} /></button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** Any album or song there is. `hers`: only albums, for her to have in a sticker. */
function Find({ leaving, hers }: { leaving: boolean; hers: boolean }) {
  const s = useAlbumSearch();
  const what = hers ? 'Any album' : 'Any album or song';
  const back = () => setDraft({ pick: hers ? 'fiona' : 'any' });
  const tap = (a: Album) => (e: { currentTarget: Element }) => {
    if (!hers) return choose(a.id, e);
    takesOff(coverIn(e), 60);
    setDraft({ pick: 'fiona', hers: a.id });
  };
  useCloses(back, !leaving);
  const [songs, setSongs] = useState<Song[]>([]);
  const term = s.q.trim();
  useEffect(() => {
    if (!term || hers) return setSongs([]);
    const ctl = new AbortController();
    const t = window.setTimeout(() => searchSongs(term, ctl.signal).then(setSongs, () => {}), 350);
    return () => {
      window.clearTimeout(t);
      ctl.abort();
    };
  }, [term, hers]);
  return (
    <div className={`dm-over${leaving ? ' leaving' : ''}`} role="dialog" aria-label={what}>
      <div className="dm-over-top"><Field value={s.q} onChange={s.setQ} placeholder={what} autoFocus /><IconButton icon="x" label="Close" onClick={back} /></div>
      <div className="dm-over-scroll scrolls" aria-busy={s.busy || undefined}>
        {term && s.busy && !s.results.length && [170, 130, 190, 240].map((w) => <BoneRow key={w} w={w} />)}
        {term && !s.busy && !s.asking && !s.results.length && !songs.length && <Empty title={s.failed ? 'Couldn’t search' : `Nothing called “${term}”`} top={80}>{s.failed && <button type="button" className="btn" onClick={s.retry}>Try again</button>}</Empty>}
        {term && s.results.slice(0, 5).map((a) => <AlbumRow key={a.id} a={a} sub={byLine(a)} onClick={tap(a)} />)}
        {term && songs.length > 0 && (
          <>
            <h2 className="list-head">Songs</h2>
            {songs.map((x) => <AlbumRow key={x.albumId + x.track} a={{ ...album(x.albumId), title: x.track }} sub={album(x.albumId).artist} onClick={(e) => take({ kind: 'song', ...x }, e)}><PlayButton albumId={x.albumId} name={x.track} /></AlbumRow>)}
          </>
        )}
        {term && s.results.slice(5).map((a) => <AlbumRow key={a.id} a={a} sub={byLine(a)} onClick={tap(a)} />)}
      </div>
    </div>
  );
}

/** What of this album: all of it, your log, or one song. */
function Choose({ a, w, leaving }: { a: Album; w: number; leaving: boolean }) {
  const { state } = useData();
  const back = () => setDraft({ pick: undefined, of: undefined });
  useCloses(back, !leaving);
  // The cover you tapped goes ahead, and the rest comes up under it.
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const g = lands();
    const box = top.current!.closest<HTMLElement>('.dm-over')!;
    if (g) flyTo(g, top.current!.querySelector<HTMLElement>('.cover')!, box);
  }, []);
  const t = useTracks(a);
  const mine = state.logs.filter((l) => l.userId === state.me && l.albumId === a.id).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  return (
    <div className={`dm-over tone${leaving ? ' leaving' : ''}`} role="dialog" aria-label={a.title} style={toneVars(a.cover.bg)}>
      <div className="dm-over-scroll scrolls">
        <div ref={top} className="dm-choose-top">
          <Cover album={a} size={TOP} />
          <div><Title text={a.title} as="h2" w={w - TOP - 14 - 52} h={78} max={26} min={17} track={-0.03} /><span className="soft">{byLine(a)}</span></div>
          <IconButton icon="x" label="Close" onClick={back} />
        </div>
        <button type="button" className="mainbar dm-whole" onClick={(e) => take({ kind: 'album', albumId: a.id }, e)}>Whole album</button>
        {mine && <button type="button" className="dm-mine" onClick={(e) => take({ kind: 'log', logId: mine.id }, e)}><span>Your log</span><Stars rating={mine.rating} size={19} /></button>}
        {t?.status !== 'none' && <h3 className="dm-or">One song</h3>}
        {!t || t.status === 'loading' ? [24, 46, 34, 58, 40, 52].map((x, i) => <div key={i} className="track-row waiting-row"><Bone on w={`${x}%`} h={13} /></div>)
          : t.status === 'ok' && t.tracks.map((x, i) => (
            <div key={`${x.disc}-${x.n}-${x.name}`} className="track-row">
              <button type="button" className="track-play" onClick={(e) => take({ kind: 'song', albumId: a.id, track: x.name }, e)}><span className="n">{i + 1}</span><span className="ellipsis grow">{x.name}</span></button>
              <PlayButton albumId={a.id} name={x.name} />
            </div>
          ))}
      </div>
    </div>
  );
}

/** What goes with it, above the field. */
function Goes({ attach }: { attach: Attach }) {
  const { state } = useData();
  const ref = useRef<HTMLDivElement>(null);
  // Straight from where you chose it, or from your hand.
  useLayoutEffect(() => {
    const g = lands();
    const cover = ref.current?.querySelector<HTMLElement>('.cover');
    if (g) flyTo(g, cover ?? null);
  }, [attach]);
  const off = <IconButton icon="x" size={21} label="Take it off" onClick={() => setDraft({ attach: undefined })} />;
  if (attach.kind === 'photo') return <div className="dm-with"><img src={photoUrl(attach.id)} alt="" /><span className="grow"><b>Photo</b></span>{off}</div>;
  const log = attach.kind === 'log' ? state.logs.find((l) => l.id === attach.logId) : undefined;
  const a = album(attach.kind === 'log' ? log?.albumId ?? '' : attach.albumId);
  return (
    <div ref={ref} className="dm-with tone" style={toneVars(a.cover.bg)}>
      <Cover album={a} size={56} />
      <span className="grow">
        <b className="ellipsis">{attach.kind === 'song' ? attach.track : a.title}</b>
        <span className="ellipsis">{attach.kind === 'song' ? a.title : attach.kind === 'log' ? 'Your log' : 'Whole album'}</span>
      </span>
      <button type="button" className="text-btn" onClick={(e) => { (document.activeElement as HTMLElement | null)?.blur(); takesOff(e.currentTarget.parentElement!.querySelector('.cover'), TOP); choose(a.id); }}>{attach.kind === 'album' ? 'One song' : 'Change'}</button>
      {off}
    </div>
  );
}

interface Pieces { at: Map<HTMLElement, DOMRect>; field: DOMRect; top: number }
/** Everything in the bar along the bottom, and where that is. */
const pieces = (foot: HTMLElement): Pieces => ({
  at: new Map([...foot.children].filter((e) => (e as HTMLElement).dataset.gone === undefined).map((e) => [e as HTMLElement, e.getBoundingClientRect()])),
  field: foot.querySelector('.dm-say')!.getBoundingClientRect(), top: foot.getBoundingClientRect().top
});
/** Something came or went. It slides up from behind the field, or under it, and the conversation goes along with the bar's edge. */
function glide(foot: HTMLElement, was: Pieces) {
  if (calm()) return;
  const now = pieces(foot);
  const how = { duration: 280, easing: EASE };
  for (const [e, r] of now.at) {
    if (e.matches('.dm-drop')) continue;
    const from = was.at.get(e);
    // The strips are above the field, the covers below it.
    const start = from ? from.top : e.matches('.dm-down') ? r.top : r.top < now.field.top ? was.field.top : was.field.bottom;
    if (Math.abs(start - r.top) > 0.5) move(e, { transform: `translateY(${start - r.top}px)` }, how);
  }
  for (const [e, r] of was.at) {
    if (e.parentNode === foot) continue;
    if (e.matches('.dm-drop')) leave(e, r, foot, { opacity: 0 }, { duration: 140 });
    else if (!e.matches('.dm-down')) leave(e, r, foot, { transform: `translateY(${(r.top < was.field.top ? now.field.top : now.field.bottom) - r.top}px)` }, how);
  }
  const by = was.top - now.top;
  const list = foot.parentElement!.querySelector<HTMLElement>('.dm-list');
  if (!list || Math.abs(by) < 1) return;
  const scroll = list.closest<HTMLElement>('.frame-scroll')!;
  const sinks = by > 0 && !foot.closest('.gliding');
  // It was still further down, where the bar's edge was: without this it would be cut off where that's going to be.
  if (sinks) Object.assign(scroll.style, { marginBottom: `${-by}px`, paddingBottom: `${by}px` });
  const a = list.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], how);
  a.onfinish = a.oncancel = () => {
    if (sinks && !foot.closest('.gliding')) scroll.style.marginBottom = scroll.style.paddingBottom = '';
  };
}

/** The bar along the bottom, with everything that comes up from it. `dropping`: a cover is on its way here. */
export function Say({ dropping, onSaid, children }: { dropping?: 'far' | 'near'; onSaid: () => void; children?: ReactNode }) {
  const { state } = useData();
  const d = useDraft();
  const field = useRef<HTMLTextAreaElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [most, setHigh] = useState(320);
  // In a low panel the conversation above it keeps a little of the room.
  const inPanel = usePanel();
  const { h } = useSize();
  const high = inPanel ? Math.max(120, Math.min(most, h - 104)) : most;
  const to = d.re ?? d.edit;
  const line = to ? timeline(state, false).find((l) => l.id === to) : undefined;
  const ready = !d.busy && (!!d.text.trim() || !!d.attach || (!!d.edit && !!line?.send));
  /** What's in the place of the keyboard. */
  const tray = d.pick === 'any' || d.pick === 'find' ? 'any' : d.pick === 'fiona' || d.pick === 'fiona-find' ? 'fiona' : undefined;
  const up = !!tray;
  const before = useRef(tray);
  useEffect(() => { before.current = tray; }, [tray]);
  const sends = useLeaving(ready, 120);
  /** The keyboard is taking the place of what's going, or the other way around: then nothing moves. */
  const still = useRef(false);

  // It was deleted while you were answering it.
  useEffect(() => {
    if (to && !line) setDraft({ re: undefined, ...(d.edit && { edit: undefined, text: '' }) });
  }, [to, line]);
  useEffect(() => () => sayTyping(false), []);
  // Long texts grow the field until there's more than fits; then the end stays in view.
  const send = () => {
    if (!ready) return;
    sayTyping(false);
    if (d.edit) reword(d.edit, d.text);
    else say(d.text, d.attach, d.re);
    setDraft(null);
    if (!d.edit) onSaid();
  };
  const stick = (name: StickerName, albumId?: string) => {
    say('', { kind: 'sticker', name, ...(albumId && { albumId }) }, d.re);
    setDraft(null);
    onSaid();
    if (!typesOnScreen) focusSay();
  };
  /** The keyboard and the tray are as tall as each other, so one takes the place of the other and nothing moves. */
  const swap = (to: 'any' | 'fiona') => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (up && tray !== to) return setDraft({ pick: to, hers: undefined });
    const frame = foot.current!.closest<HTMLElement>('.frame');
    if (frame) swapKeyboard(frame);
    still.current = typesOnScreen && (up || !!frame?.classList.contains('typing'));
    if (up) {
      setDraft({ pick: undefined });
      if (typesOnScreen) field.current?.focus({ preventScroll: true });
      else focusSay();
      return;
    }
    // The demo's bar is under it, and the keyboard covers that one too.
    setHigh(frame ? keyboardHeight(window.innerHeight) - (document.querySelector<HTMLElement>('.strip')?.offsetHeight ?? 0) : 320);
    // At the very moment the keyboard lets go of the page (keyboard.ts), or the field is at the bottom in between.
    const open = () => setDraft({ pick: to, hers: undefined });
    if (frame?.classList.contains('typing') && document.activeElement === field.current) frame.addEventListener('letgo', open, { once: true });
    else window.setTimeout(open, 0);
    field.current?.blur();
  };

  return (
    <div ref={foot} className={`dm-foot action-bar${up ? ' up' : ''}`} onPaste={(e) => {
      const file = photoIn(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      void attachPhoto(file);
    }}>
      <Around of={`${to} ${!!d.attach || !!d.busy} ${up} ${dropping}`} before={() => pieces(foot.current!)} after={(was) => {
        if (!still.current) glide(foot.current!, was);
        still.current = false;
      }} />
      {children}
      {line && (
        <div className="dm-to">
          <span className="grow"><b>{d.edit ? 'Edit' : line.by === state.me ? 'You' : userName(line.by)}</b><span className="ellipsis">{gist(state, line)}</span></span>
          <IconButton icon="x" size={21} label={d.edit ? 'Don’t change it' : 'Don’t answer it'} onClick={() => setDraft({ re: undefined, ...(d.edit && { edit: undefined, text: '' }) })} />
        </div>
      )}
      {d.busy && <div className="dm-with"><span className="dm-wait"><span className="spin" style={{ width: 22, height: 22 }} /></span><b>Photo</b></div>}
      {d.attach && <Goes attach={d.attach} />}
      <form className="dm-say" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <button type="button" className="ib dm-plus" aria-label={tray === 'any' ? 'Close' : 'Send an album, a song or a photo'} title={tray === 'any' ? 'Close' : 'Send an album, a song or a photo'} aria-expanded={tray === 'any'} disabled={!!d.edit} onMouseDown={(e) => e.preventDefault()} onClick={swap('any')}><Icon name="plus" size={26} stroke={2.3} /></button>
        <span className="grow" data-text={`${d.text || 'Message'}\u200b`}>
          <textarea ref={field} rows={1} aria-label="Message" placeholder="Message" value={d.text} maxLength={TEXT_MAX} enterKeyHint={typesOnScreen ? undefined : 'send'} autoComplete="off"
            onFocus={() => {
              if (d.pick !== 'any' && d.pick !== 'fiona') return;
              const frame = foot.current!.closest<HTMLElement>('.frame');
              if (frame) swapKeyboard(frame);
              still.current = typesOnScreen;
              setDraft({ pick: undefined });
            }}
            onChange={(e) => {
              setDraft({ text: e.target.value });
              sayTyping(!!e.target.value.trim());
            }}
            onKeyDown={(e) => {
              const last = e.key === 'ArrowUp' && !d.text && !d.attach && !d.edit && timeline(state, false).filter((l) => l.by === state.me && l.text).at(-1);
              if (last) {
                e.preventDefault();
                setDraft({ edit: last.id, text: last.text, re: undefined });
                window.setTimeout(focusSay, 0);
                return;
              }
              if (e.nativeEvent.isComposing || e.key !== 'Enter' || e.shiftKey || (typesOnScreen && !e.metaKey && !e.ctrlKey)) return;
              e.preventDefault();
              if (!e.repeat) send();
            }} />
        </span>
        {/* Her stickers, or sending what you wrote. Tapping that keeps the field in use, so the keyboard stays for the next one. */}
        <span className="dm-last">
          <button type="button" className={`dm-fiona${ready || d.edit ? ' away' : ''}`} aria-label={tray === 'fiona' ? 'Close' : 'Stickers'} title={tray === 'fiona' ? 'Close' : 'Stickers'} aria-expanded={tray === 'fiona'} disabled={ready || !!d.edit} onMouseDown={(e) => e.preventDefault()} onClick={swap('fiona')}><HerFace open={tray === 'fiona'} /></button>
          {sends.it && <button type="submit" className={`dm-send${sends.leaving ? ' leaving' : ''}`} disabled={sends.leaving} aria-label={d.edit ? 'Save' : 'Send'} onMouseDown={(e) => e.preventDefault()}><span><Icon name={d.edit ? 'check' : 'up'} size={22} stroke={2.7} /></span></button>}
        </span>
      </form>
      {tray === 'any' && <Tray h={high} swapped={!!before.current} />}
      {tray === 'fiona' && <Stickers h={high} swapped={!!before.current} re={d.re ? line : undefined} onSend={stick} />}
      {dropping && <div className={`dm-drop${dropping === 'near' ? ' on' : ''}`} style={toneVars(AMBER)}>Drop to send</div>}
    </div>
  );
}

/** What covers the conversation while you choose. `w`: how wide that is. */
export function Choosing({ w }: { w: number }) {
  const d = useDraft();
  const find = useLeaving((d.pick === 'find' || d.pick === 'fiona-find') && d.pick, 220);
  const of = useLeaving(d.pick === 'album' && d.of, 220);
  return <>{find.it && <Find key={find.it} hers={find.it === 'fiona-find'} leaving={find.leaving} />}{of.it && <Choose key={of.it} a={album(of.it)} w={w} leaving={of.leaving} />}</>;
}
