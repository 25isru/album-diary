import { useEffect, useRef, useState, type ReactNode } from 'react';
import { album } from '../data/catalog';
import { fmtShort } from '../data/dates';
import { useBreakpoint } from '../data/media';
import { closeSheet, deleteLog, logOn, missedDays, saveLog, todayKey, toast, undoPoint, useStore, type Sheet as SheetSpec } from '../data/store';
import { back } from '../router';
import { AlbumPicker } from '../components/AlbumPicker';
import { Cover } from '../components/Cover';
import { DayGrid } from '../components/DayGrid';
import { Icon } from '../components/Icon';
import { TrackField } from '../components/Tracks';
import { Sheet, StarInput } from '../components/ui';

type Spec = Extract<SheetSpec, { kind: 'log' }>;

/**
 * Logging, in two steps: choose an album, then rate it.
 * Phones and tablets show one step at a time; desktop shows both side by side.
 * Opening it with an album (from Today, a popup or a calendar day) starts on step two.
 */
export function LogSheet({ spec }: { spec: Spec }) {
  const { state } = useStore();
  const me = state.me;
  const today = todayKey();
  const two = useBreakpoint() === 'desktop';
  const editing = spec.editId ? state.logs.find((l) => l.id === spec.editId && l.userId === me) : undefined;

  const [albumId, setAlbumId] = useState<string | null>(editing?.albumId ?? spec.albumId ?? null);
  const [step, setStep] = useState<'choose' | 'rate'>(albumId ? 'rate' : 'choose');
  const [dir, setDir] = useState<'fwd' | 'back' | null>(null);

  // Day choices are worked out once, when the popup opens.
  const [days] = useState(() => {
    const loggedToday = !!logOn(state, me, today);
    const lastMissed = missedDays(state, me, today)[0] ?? null;
    const preset = spec.date && !logOn(state, me, spec.date) ? spec.date : null;
    return { loggedToday, lastMissed, initial: editing?.date ?? preset ?? (!loggedToday ? today : lastMissed) };
  });
  const [day, setDay] = useState<string | null>(days.initial);
  const [cal, setCal] = useState(false);
  const [rating, setRating] = useState(editing?.rating ?? 0);
  const [review, setReview] = useState(editing?.review ?? '');
  const [fav, setFav] = useState(editing?.favTrack ?? '');
  const heardBefore = (id: string | null) => !!id && state.logs.some((l) => l.userId === me && l.albumId === id && l.id !== editing?.id);
  const [relisten, setRelisten] = useState(editing?.relisten ?? heardBefore(albumId));

  const a = albumId ? album(albumId) : null;

  const choose = (id: string) => {
    setAlbumId(id);
    setRelisten(heardBefore(id));
    setDir('fwd');
    setStep('rate');
  };
  const backToChoose = () => {
    setDir('back');
    setStep('choose');
  };

  const canSave = !!a && !!day && rating > 0;
  const save = () => {
    if (!a || !day || !rating) return;
    const undo = undoPoint();
    saveLog({ albumId: a.id, date: day, rating, review: review.trim(), favTrack: fav.trim(), relisten }, editing?.id);
    closeSheet();
    toast(editing ? 'Saved' : day === today ? `Logged ${a.title}` : `Logged for ${fmtShort(day)}`, undo);
  };
  const remove = () => {
    if (!editing) return;
    const undo = undoPoint();
    const onPost = window.location.hash.startsWith(`#/post/${editing.id}`);
    closeSheet();
    deleteLog(editing.id);
    if (onPost) back('/feed');
    toast('Log deleted', undo);
  };
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    // Ctrl/Cmd + Enter saves from anywhere in the form.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const saveText = !a ? 'Choose an album' : !day ? 'Pick a day' : !rating ? 'Rate it to save' : editing ? 'Save changes' : day === today ? 'Save' : `Save for ${fmtShort(day)}`;
  const otherDay = day && day !== today && day !== days.lastMissed ? day : null;
  const title = editing ? 'Edit log' : 'Log an album';

  const picker = (
    <>
      <h2 className="h" style={{ paddingRight: two ? 0 : 52 }}>{title}</h2>
      <div className="stack-0" style={{ marginTop: 16 }}>
        <AlbumPicker onPick={(x) => choose(x.id)} autoFocus={!!spec.search} selectedId={two ? albumId : null} />
      </div>
    </>
  );

  const fields = a && (
    <>
      <div className="row-12" style={{ paddingRight: 52 }}>
        {!two && !editing && (
          <button type="button" className="icon-btn quiet" aria-label="Choose a different album" onClick={backToChoose}>
            <Icon name="chevronLeft" size={20} stroke={2} />
          </button>
        )}
        <Cover album={a} size={two ? 88 : 56} glow={two} />
        <span className="grow" style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span className={two ? 'h ellipsis' : 'ellipsis'} style={two ? undefined : { fontWeight: 700, fontSize: 17, lineHeight: '24px' }}>{a.title}</span>
          <span className="meta ellipsis">{a.artist} · {a.year}</span>
        </span>
      </div>

      {editing ? (
        <div className="row-8"><span className="caps">For</span><span>{fmtShort(editing.date)}</span></div>
      ) : (
        <div className="stack-8">
          <span className="caps" id="log-day">Day</span>
          <div role="radiogroup" aria-labelledby="log-day" className="day-chips">
            <button type="button" role="radio" className="choice" aria-checked={day === today && !cal} disabled={days.loggedToday} onClick={() => { setDay(today); setCal(false); }}>
              <span style={{ fontWeight: 600 }}>Today</span>
              <span className="label">{days.loggedToday ? 'Logged' : fmtShort(today)}</span>
            </button>
            <button type="button" role="radio" className="choice missed" aria-checked={!!days.lastMissed && day === days.lastMissed && !cal} disabled={!days.lastMissed}
              onClick={() => { if (days.lastMissed) setDay(days.lastMissed); setCal(false); }}>
              <span style={{ fontWeight: 600 }}>Missed day</span>
              <span className="label">{days.lastMissed ? fmtShort(days.lastMissed) : 'None'}</span>
            </button>
            <button type="button" role="radio" className="choice" aria-checked={!!otherDay || cal} aria-expanded={cal} onClick={() => setCal(!cal)}>
              <span style={{ fontWeight: 600 }}>Pick a date</span>
              <span className="label">{otherDay ? fmtShort(otherDay) : 'Calendar'}</span>
            </button>
          </div>
          {cal && (
            <div className="panel day-pop">
              <DayGrid mode="past" selected={day ?? undefined} onPick={(k) => { setDay(k); setCal(false); }} />
            </div>
          )}
        </div>
      )}

      <div className="stack-8">
        <div className="section-head">
          <span className="caps">Rating</span>
          <span className="label" style={{ color: rating ? 'var(--amber)' : 'var(--faint)', fontVariantNumeric: 'tabular-nums' }}>{rating ? `${rating.toFixed(1)} / 5` : 'Not rated'}</span>
        </div>
        <StarInput value={rating} onChange={setRating} />
      </div>

      <div className="stack-8">
        <label htmlFor="log-review" className="caps">Review</label>
        <textarea id="log-review" className="field" rows={3} value={review} onChange={(e) => setReview(e.target.value)} placeholder="What stuck with you?" maxLength={600} />
      </div>

      <div className="log-pair">
        <div className="stack-8 grow">
          <label htmlFor="log-fav" className="caps">Favourite track</label>
          <TrackField id="log-fav" album={a} value={fav} onChange={setFav} />
        </div>
        <div className="seg" role="radiogroup" aria-label="Listen">
          <button type="button" role="radio" aria-checked={!relisten} aria-pressed={!relisten} onClick={() => setRelisten(false)}>First listen</button>
          <button type="button" role="radio" aria-checked={relisten} aria-pressed={relisten} onClick={() => setRelisten(true)}>Relisten</button>
        </div>
      </div>

    </>
  );

  const del = editing && (
    <button type="button" className={`ghost danger${two ? '' : ' btn-block'}`} onClick={remove}>
      <Icon name="trash" size={18} />Delete log
    </button>
  );

  // Desktop: the buttons stay pinned to the bottom while the form scrolls.
  const pinned = (body: ReactNode) => (
    <div className="log-right">
      <div className="log-right-scroll"><div className="log-form">{body}</div></div>
      <div className="log-foot">
        {del}
        <span className="grow" />
        <button type="button" className="ghost" onClick={closeSheet}>Cancel</button>
        <button type="button" className="btn btn-primary" style={{ minWidth: 140 }} disabled={!canSave} onClick={save}>{saveText}</button>
      </div>
    </div>
  );

  if (two) {
    return editing ? (
      <Sheet label={title} bare>{pinned(fields)}</Sheet>
    ) : (
      <Sheet label={title} size="wide" bare>
        <div className="log-two">
          <div className="log-pane log-left">{picker}</div>
          {fields ? pinned(fields) : (
            <div className="log-pane log-right-empty">
              <div className="empty log-none">
                <span className="empty-icon"><Icon name="disc" size={26} stroke={1.6} /></span>
                <p className="soft">Choose an album</p>
              </div>
            </div>
          )}
        </div>
      </Sheet>
    );
  }

  const form = fields && (
    <div className="log-form">
      {fields}
      <button type="button" className="btn btn-primary btn-block" style={{ height: 52, borderRadius: 26 }} disabled={!canSave} onClick={save}>{saveText}</button>
      {del}
    </div>
  );

  return (
    <Sheet label={title} size={step === 'choose' ? 'tall' : 'normal'}>
      <div key={step} className={`log-step${dir ? ` step-${dir}` : ''}`}>
        {step === 'rate' && form ? form : picker}
      </div>
    </Sheet>
  );
}
