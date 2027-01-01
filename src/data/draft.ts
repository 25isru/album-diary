// What you're writing in Messages. It's kept here, so it's still there when you come back, and so an album's page can put
// something in it.
import { useSyncExternalStore } from 'react';
import { currentPath, go } from '../router';
import { canDock, isDocked, setDock } from './media';
import { panelled, talkIn } from './panels';
import { shrink } from './photo';
import { keepPhoto, toast, type Attach } from './store';

export interface Draft {
  text: string;
  attach?: Attach;
  /** What it answers. */
  re?: string;
  /** The one you're changing. */
  edit?: string;
  /** Choosing something to send: from the latest covers, from all there is, or what of the album in `of`. Or a sticker of Fiona, and the album she has in it. */
  pick?: 'any' | 'find' | 'album' | 'fiona' | 'fiona-find';
  of?: string;
  /** That album, if you chose one. */
  hers?: string;
  /** A photo is being made smaller. */
  busy?: boolean;
}

const NOTHING: Draft = { text: '' };
let draft = NOTHING;
const told = new Set<() => void>();
export function setDraft(next: Partial<Draft> | null) {
  draft = next ? { ...draft, ...next } : NOTHING;
  told.forEach((f) => f());
}
export const getDraft = () => draft;
const watch = (f: () => void) => {
  told.add(f);
  return () => { told.delete(f); };
};
export const useDraft = (): Draft => useSyncExternalStore(watch, () => draft);

/** Start writing. On an iPhone this only works straight from a tap. */
export const focusSay = () => {
  const el = document.querySelector<HTMLTextAreaElement>('.dm-say textarea');
  el?.focus({ preventScroll: true });
  el?.setSelectionRange(el.value.length, el.value.length);
};

/** Opens Messages: beside the page where there's room, otherwise on a page of its own. */
export function openTalk(attach?: Attach) {
  if (attach) setDraft({ attach, edit: undefined, pick: undefined, ...(draft.edit && { text: '' }) });
  if (panelled()) {
    talkIn(false);
    window.setTimeout(focusSay, 0);
  } else if (canDock()) {
    void setDock(true).then(focusSay);
  } else if (currentPath() !== '/messages') go('/messages');
}
export const toggleTalk = () => (panelled() ? talkIn(true) : isDocked() ? setDock(false) : openTalk());

export async function attachPhoto(file: File) {
  setDraft({ busy: true, pick: undefined, attach: undefined });
  try {
    const { bytes, w, h } = await shrink(file);
    const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    keepPhoto(id, bytes);
    setDraft({ busy: false, attach: { kind: 'photo', id, w, h } });
  } catch (e) {
    console.error(e);
    setDraft({ busy: false });
    toast('Couldn’t open that photo');
  }
}
/** The first picture among files that were dropped or pasted. */
export const photoIn = (d: DataTransfer | null): File | undefined => [...(d?.files ?? [])].find((f) => f.type.startsWith('image/'));
