import { useEffect, useRef, useState } from 'react';
import { attachPhoto, focusSay, getDraft, photoIn, setDraft } from '../data/draft';
import { DOCK_W, dockRange, setDock, setDockWidth, useDockWidth } from '../data/media';
import { friendOf, useData, userName } from '../data/store';
import { Choosing, Say } from './Say';
import { anyOpen } from './Sheet';
import { carries } from './moves';
import { useTalk } from './Talk';
import { IconButton } from './ui';
import { copyOf, flyTo } from './useDragSwap';

/** Messages beside the page, on a computer. Any cover on the page can be dragged into it. */
export function Dock() {
  const { state } = useData();
  const { list, over, find, down, toEnd } = useTalk();
  const w = useDockWidth();
  const ref = useRef<HTMLElement>(null);
  const [dropping, setDropping] = useState<'far' | 'near' | undefined>();
  useCarry(ref, setDropping);

  // Escape takes things off one at a time, and then closes it. Anywhere else on the page it's not about this.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = document.activeElement;
      if (e.key !== 'Escape' || anyOpen() || !(at === document.body || ref.current!.contains(at))) return;
      const d = getDraft();
      if (d.pick) setDraft({ pick: undefined });
      else if (d.edit) setDraft({ edit: undefined, text: '' });
      else if (d.re || d.attach) setDraft({ re: undefined, attach: undefined });
      else setDock(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const files = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');
  return (
    <>
      <Thumb />
      <aside ref={ref} className="dock" aria-label="Messages"
        onDragOver={(e) => { if (files(e)) { e.preventDefault(); setDropping('near'); } }}
        onDragLeave={(e) => { if (!ref.current!.contains(e.relatedTarget as Node | null)) setDropping(undefined); }}
        onDrop={(e) => {
          if (!files(e)) return;
          e.preventDefault();
          setDropping(undefined);
          const file = photoIn(e.dataTransfer);
          if (file) void attachPhoto(file).then(focusSay);
        }}>
        <header className="bar"><h2 className="back-title ellipsis">{userName(friendOf(state.me))}</h2><div className="bar-end">{find}<IconButton icon="x" label="Close messages" onClick={() => setDock(false)} /></div></header>
        <div className="frame-scroll up"><div className="page dm">{list}</div></div>
        <Say dropping={dropping} onSaid={toEnd}>{down}</Say>
        <Choosing w={w} />
        {over}
        <Edge w={w} />
      </aside>
    </>
  );
}

/** Its left edge: drag that to make it wider or narrower. Twice on it, and it's as it was. */
function Edge({ w }: { w: number }) {
  const [least, most] = dockRange();
  const [on, setOn] = useState(false);
  const grab = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    const root = document.documentElement;
    const from = e.clientX + w;
    let x = e.clientX;
    let raf = 0;
    el.setPointerCapture(e.pointerId);
    root.classList.add('is-sizing');
    setOn(true);
    const move = (m: PointerEvent) => {
      x = m.clientX;
      raf ||= requestAnimationFrame(() => {
        raf = 0;
        setDockWidth(from - x);
      });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', move);
      root.classList.remove('is-sizing');
      setOn(false);
      setDockWidth(from - x, true);
    }, { once: true });
  };
  return <div className={`dock-edge${on ? ' on' : ''}`} role="separator" aria-orientation="vertical" aria-label="How wide" aria-valuenow={w} aria-valuemin={least} aria-valuemax={most} tabIndex={0}
    onPointerDown={grab} onDoubleClick={() => setDockWidth(DOCK_W, true)} onKeyDown={(e) => {
      const to = { ArrowLeft: w + 24, ArrowRight: w - 24, Home: least, End: most }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      setDockWidth(to, true);
    }} />;
}

/** Pick up any cover on the page with the mouse. On Listen later they can be dragged already: then this only looks where it's let go. */
function useCarry(dock: { current: HTMLElement | null }, tell: (at: 'far' | 'near' | undefined) => void) {
  useEffect(() => {
    let stop = () => {};
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || e.pointerType !== 'mouse' || document.documentElement.classList.contains('locked')) return;
      // What opens it can lie on top of it.
      const cover = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches('.cover[data-album]')) as HTMLElement | undefined;
      if (!cover || dock.current!.contains(cover)) return;
      const r = cover.getBoundingClientRect();
      const id = cover.dataset.album!;
      const own = !!cover.closest('[data-drag-id]');
      let ghost: HTMLElement | null = null;
      let on = false;
      let near = false;
      const move = (m: PointerEvent) => {
        if (!on) {
          if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return;
          on = true;
          if (!own) {
            ghost = copyOf(cover, Math.min(132, Math.max(84, r.width)));
            ghost.classList.add('held');
            document.documentElement.classList.add('is-dragging');
          }
          tell('far');
        }
        if (ghost) ghost.style.transform = `translate3d(${m.clientX - ghost.offsetWidth / 2}px, ${m.clientY - ghost.offsetHeight / 2}px, 0)`;
        const is = m.clientX > dock.current!.getBoundingClientRect().left;
        if (is !== near) tell((near = is) ? 'near' : 'far');
      };
      const no = (x: Event) => x.preventDefault();
      const end = (drop: boolean) => {
        stop();
        if (!on) return;
        tell(undefined);
        document.documentElement.classList.remove('is-dragging');
        // Letting go isn't a click on what's under it.
        const swallow = (x: Event) => { x.stopPropagation(); x.preventDefault(); };
        window.addEventListener('click', swallow, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener('click', swallow, true), 0);
        const send = drop && near;
        if (ghost && send) {
          ghost.classList.remove('held');
          carries(ghost); // the bar takes it from here
        } else if (ghost) flyTo(ghost, cover);
        if (!send) return;
        setDraft({ attach: { kind: 'album', albumId: id }, pick: undefined, of: undefined, ...(getDraft().edit && { edit: undefined, text: '' }) });
        focusSay();
      };
      const up = () => end(true);
      const key = (k: KeyboardEvent) => {
        if (k.key !== 'Escape' || !on || own) return;
        k.stopPropagation();
        end(false);
      };
      const cancel = () => end(false);
      stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', key, true);
        document.removeEventListener('selectstart', no);
        document.removeEventListener('dragstart', no);
        stop = () => {};
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', key, true);
      document.addEventListener('selectstart', no);
      document.addEventListener('dragstart', no);
    };
    document.addEventListener('pointerdown', down);
    return () => {
      stop();
      document.removeEventListener('pointerdown', down);
      document.documentElement.classList.remove('is-dragging');
    };
  }, [dock, tell]);
}

/** The page's scrollbar. The browser's own would be on the far side of the conversation, and look like it belonged to that. */
function Thumb() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const root = document.documentElement;
    const at = () => {
      const all = root.scrollHeight;
      const h = window.innerHeight;
      const long = Math.max(48, (h * h) / all);
      el.hidden = all <= h + 1;
      el.style.height = `${long}px`;
      el.style.transform = `translateY(${(window.scrollY / Math.max(1, all - h)) * (h - long)}px)`;
    };
    at();
    const grown = new ResizeObserver(at);
    grown.observe(document.body);
    window.addEventListener('scroll', at, { passive: true });
    window.addEventListener('resize', at);
    return () => {
      grown.disconnect();
      window.removeEventListener('scroll', at);
      window.removeEventListener('resize', at);
    };
  }, []);
  return (
    <div ref={ref} className="page-thumb" aria-hidden="true" onPointerDown={(e) => {
      e.preventDefault();
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);
      const [y, from] = [e.clientY, window.scrollY];
      const k = (document.documentElement.scrollHeight - window.innerHeight) / Math.max(1, window.innerHeight - el.offsetHeight);
      const move = (m: PointerEvent) => window.scrollTo(0, from + (m.clientY - y) * k);
      el.addEventListener('pointermove', move);
      el.addEventListener('lostpointercapture', () => el.removeEventListener('pointermove', move), { once: true });
    }} />
  );
}
