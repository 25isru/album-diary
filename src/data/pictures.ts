import { artFile, knownAlbum } from './albums';
import type { Album } from './types';

/** The largest size of each cover that has been loaded. */
const loaded = new Map<string, string>();
export const sizeOf = (src: string) => Number(/(?:\/|front-)(\d+)(?:x\d+bb\.jpg)?$/.exec(src)?.[1]) || 0;
export const largest = (a: Album) => loaded.get(a.art);
export function had(a: Album, src: string) {
  if (sizeOf(loaded.get(a.art) ?? '') < sizeOf(src)) loaded.set(a.art, src);
}

const asked = new Set<string>();
/** Fetches the size a page opens with, so it's there by the time the page is. */
export function fetchCover(id: string) {
  const a = knownAlbum(id);
  if (!a?.art || asked.has(a.art) || sizeOf(loaded.get(a.art) ?? '') >= sizeOf(artFile(a, 600))) return;
  asked.add(a.art);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.fetchPriority = 'high';
  img.onload = () => had(a, img.src);
  img.onerror = () => asked.delete(a.art);
  img.src = artFile(a, 600);
}
