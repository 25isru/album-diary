import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { holdFrame } from '../data/keyboard';
import { usePanel } from '../data/inPanel';
import { useBreakpoint, useMedia } from '../data/media';
import { byTouch } from '../data/pointer';
import { toneVars } from '../data/tone';
import { Icon } from './Icon';
import { PanelTop } from './Panels';

/** Colours the ground behind the page too, which shows beside the scrollbar and past the ends. */
function useGround(color?: string) {
  useLayoutEffect(() => {
    if (!color) return;
    document.documentElement.style.setProperty('--ground', color);
    return () => {
      if (document.documentElement.style.getPropertyValue('--ground') === color) document.documentElement.style.removeProperty('--ground');
    };
  }, [color]);
}

/**
 * Pulled down past its top, a page on a phone comes loose from its bar, and what's behind it shows in between. Near the top
 * that's the bar's colour, so they stay one piece; further down, and past the end, it's the ground.
 */
function usePull(color: string | undefined, scroller: () => HTMLElement | null) {
  const get = useRef(scroller);
  get.current = scroller;
  useLayoutEffect(() => {
    if (!color || !byTouch()) return;
    const root = document.documentElement;
    const el = get.current();
    let on: boolean | undefined;
    const look = () => {
      const y = el ? el.scrollTop : window.scrollY;
      const end = el ? el.scrollHeight - el.clientHeight : root.scrollHeight - window.innerHeight;
      const top = y <= 0 || y < end / 2;
      if (top === on) return;
      on = top;
      if (el) el.style.background = top ? color : '';
      else if (top) root.style.setProperty('--pull', color);
      else root.style.removeProperty('--pull');
    };
    look();
    (el ?? window).addEventListener('scroll', look, { passive: true });
    return () => {
      (el ?? window).removeEventListener('scroll', look);
      if (el) el.style.background = '';
      else root.style.removeProperty('--pull');
    };
  }, [color]);
}

const watch = (el: HTMLElement, past: number, y: () => number) => {
  const look = () => el.toggleAttribute('data-past', y() > past);
  look();
  return look;
};

/**
 * A page: its bar stays put while the page scrolls under it, one row high on every page.
 * `noTabs` is for pages opened from a tab, which have a back arrow instead of the tab bar. On phones and tablets those
 * scroll inside a frame, so the keyboard can't push their bars around (see keyboard.ts). `foot` stays at the bottom.
 * `up`: it starts at its end, like a conversation, and scrolls in a frame everywhere.
 * `color` fills the whole page with an album's colour, `barColor` only the bar. The bar is marked once `past` px have
 * scrolled by (that's when it takes over the title). `over` lets the page start underneath it.
 */
/** `left`: for a page in two parts, how wide the left one is (useSplit). */
export function Page({ bar, foot, children, noTabs, up, color, barColor, over, past, busy, label, left, className = '' }: {
  bar?: ReactNode; foot?: ReactNode; children: ReactNode; noTabs?: boolean; up?: boolean; color?: string; barColor?: string; over?: boolean; past?: number; busy?: boolean; label?: string; left?: number; className?: string;
}) {
  const header = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const panel = usePanel();
  const framed = (useMedia('(max-width: 767px), (pointer: coarse) and (any-hover: none)') && noTabs) || up || !!panel;
  useGround(panel ? undefined : color);
  usePull(panel ? undefined : barColor, () => (framed ? frame.current!.querySelector<HTMLElement>('.frame-scroll') : null));
  useLayoutEffect(() => {
    if (past === undefined || !header.current) return;
    const el = framed ? frame.current!.querySelector<HTMLElement>('.frame-scroll')! : window;
    const look = watch(header.current, past, () => (el === window ? window.scrollY : (el as HTMLElement).scrollTop));
    el.addEventListener('scroll', look, { passive: true });
    return () => el.removeEventListener('scroll', look);
  }, [framed, past]);
  useLayoutEffect(() => (framed && !panel ? holdFrame(frame.current) : undefined), [framed, !panel]);

  const paint = color ? toneVars(color) : undefined;
  const cls = `${bar && !over ? ' under-bar' : ''}${noTabs ? ' no-tabs' : ''}${color ? ' tone' : ''} ${className}`;
  // The strip kept free under the bar has its colour too: a pull down brings it into view.
  const strip = bar && !over && barColor ? { background: `linear-gradient(${barColor}, ${barColor}) 0 0 / 100% calc(var(--bar-h) + 2px) no-repeat var(--c)` } : undefined;
  const divided = left === undefined ? strip : { ...strip, '--left': `${left}px` } as CSSProperties;
  const main = <main className={`page${cls}`} style={divided} aria-busy={busy || undefined} aria-label={label}>{children}</main>;
  const top = bar && <header ref={header} className={`bar${over ? ' over' : ''}${barColor || color ? ' tone' : ''}`} style={barColor ? toneVars(barColor) : undefined}>{bar}</header>;
  if (framed) {
    return (
      <div ref={frame} className={`frame${color ? ' tone' : ''}`} style={paint}>
        <div className={`frame-scroll${up ? ' up' : ''}`}>{main}</div>
        {top}
        {foot}
        {panel && <div className={`panel-tops${barColor ? ' tone' : ''}${bar ? '' : ' bare'}`} style={barColor ? toneVars(barColor) : undefined}><PanelTop /></div>}
      </div>
    );
  }
  return <div className="page-in" style={paint}>{main}{top}{foot}</div>;
}

/** The bar of a tab: its title, and what goes with it on the right. */
export function TitleBar({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <>
      {typeof title === 'string' ? <h1 className="page-title">{title}</h1> : title}
      <div className="bar-end">{children}</div>
    </>
  );
}

/** The bar of a page opened from a tab: back, a title that may only show once you've scrolled, and one or two actions. `beside` follows the title. */
export function BackBar({ title, late, onBack, beside, children }: { title?: ReactNode; late?: boolean; onBack: () => void; beside?: ReactNode; children?: ReactNode }) {
  const wide = useBreakpoint() !== 'phone';
  return (
    <>
      <div className="bar-start">
        <button type="button" className="ib" aria-label="Back" onClick={onBack}><Icon name="left" size={wide ? 27 : 24} /></button>
        {title && (late ? <span className="late ellipsis">{title}</span> : <h1 className="back-title ellipsis">{title}</h1>)}
        {beside}
      </div>
      <div className="bar-end">{children}</div>
    </>
  );
}
