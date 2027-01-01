import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { removeKept } from '../data/actions';
import { useSize } from '../data/media';
import { words } from '../data/mood';
import { closeSheet, RESERVE, todayKey } from '../data/store';
import { toneVars } from '../data/tone';
import { back } from '../router';
import { AlbumResults, Field, SavedAlbums, useAlbumSearch } from '../components/AlbumPicker';
import { openAlbum } from '../components/Log';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Title } from '../components/Title';
import { CTRL_ENTER, Sheet, useCtrlEnter } from '../components/Sheet';
import { MoodFace } from '../components/Mood';
import { IconButton, StarInput } from '../components/ui';
import { useLog, Word, type LogSpec } from './useLog';

/** Logging in a popup. What it does is in useLog. */
export function LogSheet({ spec }: { spec: LogSpec }) {
  const { bp: page, w, h } = useSize();
  // The popup has the whole window, also when the page under it makes room for Messages.
  const bp = page !== 'phone' && window.innerWidth >= 1100 ? 'desktop' : page;
  const phone = bp === 'phone';
  const typed = useRef('');
  const [writing, setWriting] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const log = useLog(spec, {
    close: closeSheet,
    saved: closeSheet,
    deleted: (remove) => {
      const onPost = window.location.hash.startsWith(`#/post/${spec.editId}`);
      closeSheet();
      remove();
      if (onPost) back('/feed');
    }
  });
  const { a, editing, inReserve, rating, setRating, review, setReview, fav, mood, relisten, setRelisten, leave, layer, save } = log;
  useCtrlEnter(() => !layer && save());
  /** Back to the search if that's where the album came from. */
  const canGoBack = !editing && !spec.albumId;
  const close = () => leave(canGoBack && phone ? log.toFind : closeSheet);

  // --- finding the album

  const find = !a && <Finder typed={typed} focus={!!spec.search} onPick={log.choose} big={!phone} keeping={spec.date === RESERVE} />;
  if (find) return <Sheet label="Log an album" size="full" className="finder">{find}</Sheet>;
  if (!a) return null;

  const openDay = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    log.openMenu('day', phone || bp === 'desktop' ? r.left : r.right - 378, r.bottom + 6);
  };
  const openTrack = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    log.openMenu('track', bp === 'desktop' ? r.left : r.left + 40, r.top - 6, true);
  };
  const layers = log.layers(phone);

  // --- the log itself, in the album's colour

  const small = phone && h < 720;
  const W = phone ? w : bp === 'desktop' ? 400 : 468;
  const stars = Math.min(small ? 62 : 66, Math.floor((W - 26) / 5));
  const dayBox = <button type="button" className="ink-box day-box" aria-label={`${log.dayText}, change the day`} onClick={openDay}>{log.dayText}<Icon name="down" size={16} stroke={2.6} /></button>;
  const xBox = <IconButton icon="x" className="ink-box" size={24} stroke={2.3} label="Close" onClick={() => void close()} />;
  const cover = (px: number) => (
    <button type="button" className="flat log-art" aria-label={`${a.title}, the album`} onClick={() => void leave(() => { closeSheet(); openAlbum(a.id); })}><Cover album={a} px={px} /></button>
  );
  const heads = (
    <>
      <Title text={a.title} as="h1" w={W - (phone ? 32 : 40)} h={phone ? (small ? 32 : 36) : 92} max={phone ? (small ? 30 : 34) : 44} min={phone ? 17 : 24} />
      <div className="log-by">{[a.artist, a.year].filter(Boolean).join(', ')}</div>
    </>
  );
  const called = <Word log={log} w={W - (phone ? 32 : 40)} />;
  const rows = (
    <div className="log-rows">
      <button type="button" className="log-row mood-row" onClick={log.openMood}><Icon name="cat" size={21} />Mood<span className="value ellipsis">{words(mood) || 'None'}</span>{mood.length > 0 && <MoodFace mood={mood} h={52} day={todayKey()} live />}</button>
      <button type="button" className="log-row" onClick={openTrack}><Icon name="note" size={21} />Favourite track<span className="value ellipsis">{fav || 'None'}</span></button>
      <div className="log-row"><Icon name="again" size={21} />Listened before
        <span className="yesno" role="group" aria-label="Listened before">
          <button type="button" aria-pressed={!relisten} onClick={() => setRelisten(false)}><span>No</span></button>
          <button type="button" aria-pressed={relisten} onClick={() => setRelisten(true)}><span>Yes</span></button>
        </span>
      </div>
      {editing && <button type="button" className="log-row" onClick={() => log.setLayer('delete')}><Icon name="trash" size={21} />Delete log</button>}
      {inReserve && <button type="button" className="log-row" onClick={() => { closeSheet(); removeKept(inReserve); }}><Icon name="trash" size={21} />Remove from reserve</button>}
    </div>
  );
  const bar = <button type="button" className="mainbar" title={CTRL_ENTER} disabled={!log.canSave} onClick={save}>{log.saveText}</button>;

  if (phone) {
    // Writing has the page to itself: the field is at the top, where the keyboard can't reach it.
    const write = () => {
      flushSync(() => setWriting(true));
      const el = area.current;
      el?.focus({ preventScroll: true });
      el?.setSelectionRange(el.value.length, el.value.length);
    };
    return (
      <Sheet label={`Log ${a.title}`} size="full" className="tone log-page" style={toneVars(a.cover.bg)} onClose={() => (writing ? (setWriting(false), false) : close())} onBack={writing ? () => setWriting(false) : canGoBack ? () => void close() : undefined}>
        <div className="log-step log-fill" inert={writing || undefined}>
          <div className="log-cover">{cover(w)}{xBox}{dayBox}</div>
          <div className="log-main scrolls">
            {heads}
            <StarInput value={rating} onChange={setRating} size={stars} className="spread" />
            {called}
            <button type="button" className="log-text" onClick={write} aria-label={review ? 'Change what you wrote' : undefined}><span className={review ? undefined : 'none'}>{review || 'Write something'}</span></button>
            {rows}
          </div>
          {bar}
        </div>
        {writing && (
          <div className="write">
            <div className="write-top">
              <Cover album={a} size={48} />
              <span className="row-text"><Title text={a.title} w={w - 160} h={24} max={20} /><span className="by ellipsis">{a.artist}</span></span>
              <button type="button" className="text-btn" onClick={() => setWriting(false)}>Done</button>
            </div>
            <StarInput value={rating} onChange={setRating} size={40} />
            <textarea ref={area} aria-label="Review" placeholder="Write something" value={review} onChange={(e) => setReview(e.target.value)} maxLength={600} />
          </div>
        )}
        {layers}
      </Sheet>
    );
  }

  const text = <textarea className="log-area" aria-label="Review" placeholder="Write something" value={review} onChange={(e) => setReview(e.target.value)} maxLength={600} autoFocus={bp === 'desktop' && !!rating} />;
  const starRow = <StarInput value={rating} onChange={setRating} size={bp === 'desktop' ? 62 : 80} />;
  return (
    <Sheet label={`Log ${a.title}`} size="full" className={`tone log-dialog ${bp}`} style={toneVars(a.cover.bg)} onClose={() => leave(closeSheet)}>
      <div className="log-cover">{cover(600)}{bp === 'tablet' && <>{xBox}{dayBox}</>}</div>
      <div className="log-side">
        {bp === 'desktop' && <div className="log-boxes">{dayBox}{xBox}</div>}
        <div className="log-main scrolls">
          {heads}
          {starRow}
          {called}
          {text}
          {rows}
        </div>
        {bar}
      </div>
      {layers}
    </Sheet>
  );
}

/** `keeping`: for the reserve, so what's in it already doesn't have to be offered. */
function Finder({ typed, focus, onPick, big, keeping }: { typed: { current: string }; focus: boolean; onPick: (id: string) => void; big: boolean; keeping: boolean }) {
  const search = useAlbumSearch(typed);
  const [auto] = useState(big || (focus && !typed.current));
  const open = search.q.trim();
  return (
    <>
      <div className="find-top amber">
        <div className="find-title"><h1>Log an album</h1><IconButton icon="x" size={26} stroke={2.3} label="Close" onClick={closeSheet} /></div>
        <Field value={search.q} onChange={search.setQ} placeholder="Search any album" autoFocus={auto} className="dark" />
      </div>
      <div className="sheet-scroll find-list">
        {open && <AlbumResults search={search} big={big} onPick={(a) => onPick(a.id)} onLogged={(a) => { closeSheet(); openAlbum(a.id); }} />}
        {(!open || search.failed) && <SavedAlbums big={big} reserve={!keeping} onPick={(a) => onPick(a.id)} />}
      </div>
    </>
  );
}
