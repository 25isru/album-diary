// Shared-element morph for album covers: the cover you tapped grows into the cover on
// the next screen, and shrinks back into place when you go back. A page can show the
// same log twice (calendar and Recent, say), so each cover also names its slot and
// only the slot you tapped from carries the transition name.

const NAME = 'cover-active';
let active: { id: string; slot: string } | null = null;

/** The post page's cover is the other end of every morph, so it matches any slot. */
export function morphName(id: string | undefined, slot: string): string | undefined {
  if (!id || !active || active.id !== id) return undefined;
  return slot === 'post' || slot === active.slot ? NAME : undefined;
}

/** Call right before navigating from a cover tagged with this id and slot. */
export function morphFrom(id: string, slot: string) {
  active = { id, slot };
  let named = false;
  document.querySelectorAll<HTMLElement>('[data-cover]').forEach((el) => {
    const on = !named && el.dataset.cover === id && el.dataset.slot === slot;
    el.style.setProperty('view-transition-name', on ? NAME : 'none');
    if (on) named = true;
  });
}
