import { useEffect, type MouseEvent, type ReactNode } from 'react';
import { appUrl, serviceUrl, type Service } from '../data/albums';
import { wantSpotify } from '../data/genres';
import { deviceName } from '../data/media';
import { openSheet, toast, useData } from '../data/store';
import type { Album } from '../data/types';

/**
 * Opens an album in the music app itself on a computer. A page can't ask whether there is one, but the window loses the
 * focus when it opens (or when the browser asks first). If nothing happened, there's the website.
 * Ctrl or the middle button still opens the website in a tab.
 */
export function playInApp(e: MouseEvent, a: Album, where: Service) {
  const app = deviceName() === 'computer' && !e.ctrlKey && !e.metaKey && !e.shiftKey ? appUrl(a, where) : null;
  if (!app) return;
  e.preventDefault();
  const opened = () => {
    window.clearTimeout(wait);
    window.removeEventListener('blur', opened);
  };
  const wait = window.setTimeout(() => {
    opened();
    toast(`${where} didn’t open`, { label: 'Use the website', run: () => window.open(serviceUrl(a, where), '_blank', 'noreferrer') });
  }, 3500);
  window.addEventListener('blur', opened);
  window.location.href = app;
}

/**
 * Plays an album where you play albums. A real link, so an iPhone opens the music app itself.
 * The first time, it asks where that is.
 */
export function PlayLink({ a, className, children }: { a: Album; className?: string; children: ReactNode }) {
  const { state } = useData();
  const where = state.settings[state.me]?.playIn;
  useEffect(() => {
    if (!where || where === 'Spotify') wantSpotify(a);
  }, [a, where]);
  return where
    ? <a className={className} href={serviceUrl(a, where)} target="_blank" rel="noreferrer" title={`Opens ${where}`} onClick={(e) => playInApp(e, a, where)}>{children}</a>
    : <button type="button" className={className} onClick={() => openSheet({ kind: 'play', albumId: a.id })}>{children}</button>;
}
