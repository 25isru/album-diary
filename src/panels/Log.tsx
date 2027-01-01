import { useEffect, useEffectEvent, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { removeKept } from '../data/actions';
import { knownAlbum } from '../data/albums';
import { fmtDay } from '../data/dates';
import { PanelIn, PanelRoute, PanelSize, usePanel } from '../data/inPanel';
import { words } from '../data/mood';
import { canGoBack, isIn, leavePanel, lent, logIn, logPath, turnInto, writing, writingIn, type Writing } from '../data/panels';
import { usePane } from '../data/shape';
import { RESERVE, sheetOpen, toast, todayKey } from '../data/store';
import { dropUnfinished, keepUnfinished, unfinished, useUnfinished } from '../data/unfinished';
import { useRoute } from '../router';
import { AlbumResults, AlbumRow, Field, SavedAlbums, useAlbumSearch } from '../components/AlbumPicker';
import { openAlbum } from '../components/Log';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { MoodFace } from '../components/Mood';
import { Pane, Shut } from '../components/Pane';
import { anyOpen, CTRL_ENTER } from '../components/Sheet';
import { Title } from '../components/Title';
import { IconButton, StarInput, Stars } from '../components/ui';
import { useLog, Word } from '../sheets/useLog';

const clamp = (x: number, least: number, most: number) => Math.max(least, Math.min(most, x));

/** Writing a log in a panel: find the album, then write. It stays as you left it, also when you close it halfway. */
export function LogPane() {
  const { params } = useRoute();
  const spec = writingIn(params);
  if (!spec.editId && !(spec.albumId && knownAlbum(spec.albumId))) return <Find spec={spec} />;
  return <Write key={`${spec.editId ?? ''} ${spec.albumId ?? ''} ${spec.date ?? ''}`} spec={spec} />;
}

function Write({ spec }: { spec: Writing }) {
  const panel = usePanel()!;
  const { w, h, shape } = usePane();
  /** In a panel of its own it becomes what you wrote. After choosing too: that's done. */
  const alone = useRef(false);
  const log = useLog({ kind: 'log', ...spec }, {
    drafts: true,
    close: () => leavePanel(panel.id),
    saved: (id) => {
      alone.current = !spec.editId && (!canGoBack(panel.id) || lent(panel.id) === '/pick');
      if (alone.current) turnInto(panel.id, `/post/${id}`);
      else leavePanel(panel.id);
    },
    deleted: (remove) => {
      remove();
      leavePanel(panel.id, `/post/${spec.editId}`);
    },
    // Taken back, it's here again to go on with.
    undone: (was) => {
      if (was.editId) return;
      keepUnfinished(was);
      if (alone.current) turnInto(panel.id, logPath({ albumId: was.albumId }));
      else logIn(panel.id, { albumId: was.albumId });
    }
  });
  const { a, editing, inReserve, rating, setRating, review, setReview, fav, mood, relisten, setRelisten, save, canSave } = log;

  // Closed halfway, or on to something else: what you wrote is kept, and it says so.
  const left = useEffectEvent(() => {
    if (!log.changed || !a) return;
    const [id, edit] = [a.id, editing?.id];
    // It only went to another place.
    const on = writing();
    if (on.open && on.editId === edit && (edit || on.albumId === id)) return;
    if (unfinished(id, edit)) toast('Draft saved', { label: 'Discard', run: () => dropUnfinished(id, edit) });
  });
  const going = useRef(0);
  useEffect(() => {
    window.clearTimeout(going.current);
    return () => { going.current = window.setTimeout(left, 0); };
  }, []);
  const key = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || e.repeat || !isIn(panel.id) || anyOpen() || sheetOpen()) return;
    e.preventDefault();
    save();
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => key(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  if (!a) return null;

  const color = a.cover.bg;
  const out = <PanelSize.Provider value={null}><PanelIn.Provider value={null}><PanelRoute.Provider value={null}>{log.layers(false)}</PanelRoute.Provider></PanelIn.Provider></PanelSize.Provider>;
  const art = (px: number) => (
    <div className="pn-art" data-part="cover" style={{ width: px, height: px }}>
      <button type="button" className="flat" aria-label={`${a.title}, the album`} onClick={() => openAlbum(a.id)}><Cover album={a} px={px} slot="post" /></button>
      {spec.found && shape !== 'strip' && shape !== 'rail' && <IconButton icon="left" size={23} stroke={2.3} className="ink-box back-box" label="Another album" onClick={() => turnInto(panel.id, logPath({ date: spec.date }))} />}
    </div>
  );
  const shortly = shape === 'strip' || shape === 'rail' ? (rating || editing ? (editing ? 'Save' : 'Log it') : 'Save') : log.saveText;
  const bar = (height: number, size: number) => <button type="button" className="mainbar" title={CTRL_ENTER} style={{ height, lineHeight: `${height}px`, fontSize: size }} disabled={!canSave} onClick={save}>{shortly}</button>;
  const stars = (size: number) => <StarInput value={rating} onChange={setRating} size={size} />;

  if (shape === 'rail') {
    return (
      <Shut color={color} label={`Log ${a.title}`} shape="rail">
        {art(w)}
        <div className="pn-head" style={{ padding: '12px 10px' }}><Title text={a.title} w={w - 20} h={Math.min(150, h - w - 150)} max={24} min={13} /><span className="by ellipsis">{a.artist}</span></div>
        <div className="pn-push" />
        <div className="lg-rail">{stars(19)}</div>
        {bar(52, 17)}
      </Shut>
    );
  }
  if (shape === 'strip') {
    const star = w > 700 ? 36 : 28;
    const room = w - h - star * 5 - 150;
    return (
      <Shut color={color} label={`Log ${a.title}`} shape="strip">
        {art(h)}
        {room > 90 && <div className="pn-head" style={{ width: Math.min(room, w > 860 ? 260 : 400), padding: '0 18px' }}><Title text={a.title} w={Math.min(room, w > 860 ? 260 : 400) - 36} h={46} max={30} min={15} /><span className="by ellipsis">{a.artist}</span></div>}
        <div className="pn-head" style={{ padding: room > 90 ? 0 : '0 0 0 14px' }}>{stars(star)}</div>
        {w > 860 ? <input className="lg-line" aria-label="Review" placeholder="Write something" value={review} onChange={(e) => setReview(e.target.value)} maxLength={600} /> : <div className="pn-push" />}
        <div className="lg-go">{bar(h, 20)}</div>
      </Shut>
    );
  }

  // --- its parts

  const atMenu = (e: MouseEvent<HTMLElement>, what: 'day' | 'track') => {
    const r = e.currentTarget.getBoundingClientRect();
    const up = r.bottom > window.innerHeight * 0.55;
    log.openMenu(what, r.left, up ? r.top - 6 : r.bottom + 6, up);
  };
  const day = (text?: string) => <button type="button" className="ink-box day-box" aria-label={`${log.dayText}, change the day`} onClick={(e) => atMenu(e, 'day')}>{text ?? log.dayText}<Icon name="down" size={16} stroke={2.6} /></button>;
  const title = (W: number, H: number, max: number) => <Title text={a.title} as="h1" w={W} h={H} max={max} min={16} lh={1.02} track={-0.035} />;
  const by = (px: number) => <div className="log-by" style={{ fontSize: px, lineHeight: `${Math.round(px * 1.35)}px` }}>{[a.artist, a.year].filter(Boolean).join(', ')}</div>;
  const bin = editing ? { label: 'Delete log', run: () => log.setLayer('delete') } : inReserve ? { label: 'Remove from reserve', run: () => { log.finish(); leavePanel(panel.id); removeKept(inReserve); } } : null;
  const rows = (
    <div className="log-rows" data-part="rows">
      <button type="button" className="log-row mood-row" onClick={log.openMood}><Icon name="cat" size={21} />Mood<span className="value ellipsis">{words(mood) || 'None'}</span>{mood.length > 0 && <MoodFace mood={mood} h={46} day={todayKey()} live />}</button>
      <button type="button" className="log-row" onClick={(e) => atMenu(e, 'track')}><Icon name="note" size={21} />Favourite track<span className="value ellipsis">{fav || 'None'}</span></button>
      <div className="log-row"><Icon name="again" size={21} />Listened before
        <span className="yesno" role="group" aria-label="Listened before">
          <button type="button" aria-pressed={!relisten} onClick={() => setRelisten(false)}><span>No</span></button>
          <button type="button" aria-pressed={relisten} onClick={() => setRelisten(true)}><span>Yes</span></button>
        </span>
      </div>
      {bin && <button type="button" className="log-row" onClick={bin.run}><Icon name="trash" size={21} />{bin.label}</button>}
    </div>
  );
  // With little room they're next to each other, each with what you chose in the place of its name.
  const cells = (height: number, W: number) => {
    const slim = W / 3 < 108;
    return (
    <div className={`lg-cells${slim ? ' slim' : ''}`} data-part="rows" style={{ height }}>
      <button type="button" className={mood.length ? 'on' : undefined} aria-label={`Mood: ${words(mood) || 'none'}`} onClick={log.openMood}>{mood.length ? <MoodFace mood={mood} h={26} day={todayKey()} live /> : <Icon name="cat" size={20} />}<span className="ellipsis">{words(mood) || 'Mood'}</span></button>
      <button type="button" className={fav ? 'on' : undefined} aria-label={`Favourite track: ${fav || 'none'}`} onClick={(e) => atMenu(e, 'track')}><Icon name="note" size={20} /><span className="ellipsis">{fav || (slim ? 'Track' : 'Favourite track')}</span></button>
      <button type="button" className={relisten ? 'on' : undefined} aria-pressed={relisten} onClick={() => setRelisten(!relisten)}><Icon name="again" size={20} /><span className="ellipsis">{relisten ? (slim ? 'Again' : 'Heard before') : slim ? 'First' : 'First listen'}</span></button>
      {bin && <button type="button" className="bin" aria-label={bin.label} title={bin.label} onClick={bin.run}><Icon name="trash" size={20} /></button>}
    </div>
    );
  };
  const text = (size: number) => <textarea className="log-area lg-text" data-part="text" style={{ fontSize: size, lineHeight: `${Math.round(size * 1.4)}px` }} aria-label="Review" placeholder="Write something" value={review} onChange={(e) => setReview(e.target.value)} maxLength={600} />;

  /** From the stars down, in `W` by `H`. What you write gets whatever the rest leaves. */
  const body = (W: number, H: number, pad: number) => {
    const ww = W - pad * 2;
    const beside = log.word !== null && H < 420;
    const star = Math.floor(beside ? clamp(Math.min(H * 0.2, (ww * 0.56) / 5.4), 28, 62) : clamp((ww + 12) / 5.1, 28, 64));
    const starH = star + 14;
    const wordH = log.word !== null && !beside ? 42 : 0;
    const joined = H < 250;
    const barH = H < 250 ? 50 : H < 420 ? 58 : 70;
    const free = H - starH - wordH - barH;
    const long = free - (bin ? 4 : 3) * 48 >= 110;
    return (
      <div className="lg-body" style={{ height: H }}>
        <div className="lg-stars" data-part="stars" style={{ padding: `${beside ? 8 : 12}px ${pad - 3}px 0` }}>{stars(star)}{beside && <Word log={log} w={ww - star * 5 - 24} h={star} max={Math.min(34, star * 0.8)} />}</div>
        {wordH > 0 && <div style={{ padding: `0 ${pad}px` }}><Word log={log} w={ww} /></div>}
        <div className="lg-write" style={{ padding: `${H < 300 ? 8 : 14}px ${pad}px 0` }}>{text(free - (long ? 144 : 56) < 90 ? 17 : 19)}</div>
        {joined ? <div className="lg-last">{cells(barH, W - 150)}{bar(barH, 19)}</div> : <>{long ? rows : cells(60, W)}{bar(barH, barH < 60 ? 20 : 24)}</>}
      </div>
    );
  };
  const pane = (kind: string, x: 'bare' | 'cover', children: ReactNode) => <Pane color={color} label={`Log ${a.title}`} shape={kind} className={`log-pane ${kind}`} x={x}>{children}{out}</Pane>;

  // --- and where they go

  const low = h < 350;
  if (low ? w - h >= 400 : w >= 560) {
    const side = Math.round(clamp(w * 0.46, 300, 560));
    let c = low ? h : Math.min(h, w - side);
    if (!low && h - c < 104) c = w - h >= 300 ? h : h - 104;
    const under = h - c;
    const R = w - c;
    const pad = R < 360 ? 16 : 24;
    const W = R - pad * 2;
    const high = under >= 84;
    // Low and wide: the stars beside what you write.
    if (low && R >= 560) {
      const L = Math.round(clamp(R * 0.42, 250, 380));
      const star = Math.floor(clamp((L - pad * 2) / 5.4, 34, 60));
      const barH = h < 290 ? 56 : 64;
      const top = h - barH;
      const fixed = star + 12 + (log.word !== null ? 38 : 0);
      return pane('low', 'bare', (
        <>
          {art(c)}
          <div className="lg-body" style={{ width: R, height: h }}>
          <div className="pn-row">
          <div className="pn-head" style={{ width: L, height: top, padding: `16px ${pad}px 10px` }}>
            <div data-part="head">{title(L - pad * 2, top - fixed - 26 - 26, 56)}{by(16)}</div>
            <div className="pn-push" />
            <div data-part="stars" className="lg-stars">{stars(star)}</div>
            <Word log={log} w={L - pad * 2} />
          </div>
          <div className="lg-body" style={{ flex: 1, height: top }}>
            <div className="lg-top" style={{ padding: `12px 8px 0 20px` }}>{day()}</div>
            <div className="lg-write" style={{ padding: '10px 20px 0' }}>{text(18)}</div>
          </div>
          </div>
          <div className="lg-last">{cells(barH, R * 0.7)}{bar(barH, 21)}</div>
          </div>
        </>
      ));
    }
    const headH = high || low ? 0 : clamp(h * 0.16, 64, 110);
    return pane(high ? 'beside' : 'beside-top', 'bare', (
      <>
        <div className="pn-left" style={{ width: c }}>
          {art(c)}
          {high && <div className="pn-head pn-under" data-part="head" style={{ height: under, padding: `0 ${c < 420 ? 20 : 28}px` }}>{title(c - (c < 420 ? 40 : 56), under - 24 - 26, Math.min(110, under * 0.5))}{by(c < 420 ? 16 : 18)}</div>}
        </div>
        <div className="pn-right">
          <div className="lg-top" style={{ height: 58, gap: 14, padding: `8px ${low ? 52 : pad}px 0 ${pad}px` }}>{low && <div className="pn-head pn-fill" data-part="head">{title(W - 28 - 130, 26, 26)}{by(15)}</div>}{day()}</div>
          {!high && !low && <div className="pn-head" data-part="head" style={{ height: headH, padding: `0 ${pad}px` }}>{title(W, headH - 24, 48)}{by(16)}</div>}
          {body(R, h - 58 - headH, pad)}
        </div>
      </>
    ));
  }
  if (h - w >= 430) {
    return pane('stack', 'cover', (
      <div className="pn-col">
        {art(w)}
        <div className="lg-head" style={{ height: 76 }}><div className="pn-head pn-fill" data-part="head">{title(w - 32 - 130, 40, 32)}{by(16)}</div>{day()}</div>
        {body(w, h - w - 76, 16)}
      </div>
    ));
  }
  const c = Math.round(clamp(h * 0.25, 116, Math.min(w * 0.42, 190)));
  const R = w - c - 32;
  return pane('block', 'bare', (
    <div className="pn-col">
      <div className="pn-row" style={{ height: c }}>
        {art(c)}
        <div className="pn-head pn-fill" style={{ padding: c < 130 ? '9px 16px 0' : '14px 16px 0' }}>
          <div data-part="head">{title(R - 40, c - (c < 130 ? 9 : 14) - 24 - 48, c < 130 ? 24 : 40)}{by(c < 130 ? 15 : 16)}</div>
          <div className="pn-push" />
          <div className="lg-top">{day()}</div>
        </div>
      </div>
      {body(w, h - c, 16)}
    </div>
  ));
}

// ---------------------------------------------------------------------------

/** What was typed, for when you come back to it. */
const typed = { current: '' };

/** Which album it was. What you hadn't finished is at the top. */
function Find({ spec }: { spec: Writing }) {
  const panel = usePanel()!;
  const { w, h, shape } = usePane();
  const search = useAlbumSearch(typed);
  const drafts = useUnfinished().filter((x) => knownAlbum(x.albumId));
  const open = search.q.trim();
  const choose = (albumId: string) => turnInto(panel.id, logPath({ albumId, date: spec.date, found: true }));
  // Opened from the menu you go on typing. Not while it's only there from last time.
  const [auto] = useState(() => isIn(panel.id));
  if (shape === 'strip' || shape === 'rail') {
    return <Shut label="Log an album" shape={shape} className="amber lg-shut"><Icon name="plus" size={30} stroke={2.6} /><Title text="Log an album" w={shape === 'rail' ? w - 20 : w - 240} h={shape === 'rail' ? 100 : 40} max={shape === 'rail' ? 24 : 32} min={14} /></Shut>;
  }
  const big = w >= 560;
  const beside = shape === 'low' && w >= 620;
  return (
    <Pane label="Log an album" shape={`find ${beside}`} className={`finder lg-find${beside ? ' beside' : ''}${h < 480 ? ' tight' : ''}`}>
      <div className="lg-find-in">
        <div className="find-top amber">
          <div className="find-title"><h1>Log an album</h1></div>
          <Field value={search.q} onChange={search.setQ} placeholder="Search any album" autoFocus={auto} className="dark" />
        </div>
        <div className="find-list" data-scroll="">
          {open && <AlbumResults search={search} big={big} onPick={(a) => choose(a.id)} onLogged={(a) => openAlbum(a.id)} />}
          {(!open || search.failed) && (
            <>
              {drafts.length > 0 && (
                <section aria-label="Drafts"><h2 className="list-head">Drafts</h2>{drafts.map((x) => {
                  const a = knownAlbum(x.albumId)!;
                  return (
                    <AlbumRow key={x.editId ?? a.id} a={a} big={big} sub={<span className="res-sub">{x.rating > 0 && <Stars rating={x.rating} size={14} />}<span className="ellipsis">{x.review.trim() || (x.editId ? 'Not saved yet' : x.day && x.day !== RESERVE && x.day !== todayKey() ? fmtDay(x.day) : a.artist)}</span></span>}
                      onClick={() => turnInto(panel.id, logPath({ albumId: x.editId ? undefined : a.id, editId: x.editId, found: true }))}>
                      <IconButton icon="trash" size={20} label="Discard this draft" onClick={() => { dropUnfinished(a.id, x.editId); toast('Draft discarded', () => keepUnfinished(x)); }} />
                    </AlbumRow>
                  );
                })}</section>
              )}
              <SavedAlbums big={big} reserve={spec.date !== RESERVE} onPick={(a) => choose(a.id)} />
            </>
          )}
        </div>
      </div>
    </Pane>
  );
}
