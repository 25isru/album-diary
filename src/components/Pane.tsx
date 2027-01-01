import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { usePanel } from '../data/inPanel';
import { canGoBack, openUp } from '../data/panels';
import { toneVars } from '../data/tone';
import { back } from '../router';
import { calm } from './moves';
import { PanelTop } from './Panels';
import { IconButton } from './ui';

// A page in a panel that has any shape. It fills it exactly: nothing in it is wider or higher than the panel, and only what's
// marked `data-scroll` scrolls.

/**
 * When it takes another shape, its parts go to their new places instead of being there all at once. They're what has
 * `data-part`, by name. `shape`: what it looks like now. Only when that changes does anything move, not for every pixel.
 */
export function useShift(box: RefObject<HTMLElement | null>, shape: string) {
  const was = useRef<{ shape: string; at: Map<string, DOMRect> } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const o = el.getBoundingClientRect();
    const at = new Map<string, DOMRect>();
    const parts = [...el.querySelectorAll<HTMLElement>('[data-part]')];
    for (const e of parts) {
      const r = e.getBoundingClientRect();
      at.set(e.dataset.part!, new DOMRect(r.left - o.left, r.top - o.top, r.width, r.height));
    }
    const from = was.current;
    was.current = { shape, at };
    if (!from || from.shape === shape || calm()) return;
    for (const e of parts) {
      const [a, b] = [from.at.get(e.dataset.part!), at.get(e.dataset.part!)!];
      if (!b.width) continue;
      const first: Keyframe = !a?.width ? { opacity: 0 }
        : e.dataset.part!.startsWith('cover') ? { transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` }
        : { opacity: 0, transform: `translate(${Math.max(-60, Math.min(60, a.left - b.left))}px, ${Math.max(-60, Math.min(60, a.top - b.top))}px)` };
      e.animate([first, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.32, .72, 0, 1)' });
    }
  });
}

/**
 * `color` fills it with an album's colour. `x`: what's under the × in the corner: a cover, or nothing. `foot` stays at the
 * bottom. `shape`: see useShift.
 */
export function Pane({ color, label, x = 'bare', xOn, bar, foot, footH, shape, className = '', children }: {
  color?: string; label?: string; x?: 'bare' | 'cover'; /** Or the colour that's there. */ xOn?: string; bar?: ReactNode; foot?: ReactNode; /** How high that is. */ footH?: number; shape: string; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useShift(ref, shape);
  return (
    <div ref={ref} className={`frame pane${color ? ' tone' : ''} ${className}`} data-shape={shape} style={{ ...(color && toneVars(color)), ...(footH && { '--foot': `${footH}px` }) } as CSSProperties}>
      {bar && <header className="bar">{bar}</header>}
      <main className={`page pane-in${bar ? ' under-bar' : ''}`} aria-label={label}>{children}</main>
      {foot}
      <div className={`panel-tops${bar ? '' : ` bare${x === 'cover' ? ' on-cover' : ''}`}${xOn ? ' tone' : ''}`} style={xOn ? toneVars(xOn) : undefined}><PanelTop /></div>
    </div>
  );
}

/** One that's pulled shut: only the main thing. Press it anywhere else, and it opens again. */
export function Shut({ color, label, shape, children, className = '' }: { color?: string; label: string; shape: 'strip' | 'rail'; children: ReactNode; className?: string }) {
  const panel = usePanel()!;
  const press = (e: MouseEvent) => {
    if (!(e.target as Element).closest('button, a, input, textarea, [role=slider]')) openUp(panel.id);
  };
  return (
    <div className={`frame pane shut is-${shape}${color ? ' tone' : ''} ${className}`} style={color ? toneVars(color) : undefined} onClick={press}>
      <main className="page pane-in" aria-label={label}>{children}</main>
      <div className="panel-tops bare"><PanelTop /></div>
    </div>
  );
}

/** Back, on the corner of a cover. Only if there's something to go back to. */
export function BackOn({ to = '/feed' }: { to?: string }) {
  const panel = usePanel()!;
  return canGoBack(panel.id) ? <IconButton icon="left" size={23} stroke={2.3} className="ink-box back-box" label="Back" onClick={() => back(to)} /> : null;
}
