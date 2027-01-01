import type { SVGProps } from 'react';

const P = {
  bell: 'M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5M10 20a2.2 2.2 0 0 0 4 0',
  plus: 'M12 5v14M5 12h14',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.7-4.7',
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z',
  chat: 'M4 5h16v11.5H10L5.5 20v-3.5H4z',
  right: 'M9 5.5l6.5 6.5L9 18.5',
  left: 'M15 5.5L8.5 12l6.5 6.5',
  down: 'M6 9.5l6 6 6-6',
  today: 'M5 5.5h14v14H5zM5 10h14M9 3.5v4M15 3.5v4',
  feed: 'M4 6h16M4 12h16M4 18h10',
  library: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  size: 'M2.5 12h6v6h-6zM11.5 7h11v11h-11z',
  mark: 'M7 4h10v16l-5-4-5 4z',
  send: 'M20 4L10.5 13.5M20 4l-6 16-3.5-6.5L4 10z',
  note: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  again: 'M5 12a7 7 0 0 1 12-5l2 2M19 4.5V9h-4.5M19 12a7 7 0 0 1-12 5l-2-2M5 19.5V15h4.5',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  shrink: 'M19 5l-6 6M13 6v5h5M5 19l6-6M11 18v-5H6',
  grow: 'M13 11l6-6M14 5h5v5M11 13l-6 6M10 19H5v-5',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  pen: 'M4 20l1-4.5L16.5 4a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19z',
  trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7',
  mic: 'M16 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM11.1 7.4L4 17.2a1.3 1.3 0 0 0 .1 1.7l1 1a1.3 1.3 0 0 0 1.7.1l9.8-7.1M11.3 9.7l3 3',
  up: 'M12 20V4.5M5.5 11L12 4.5l6.5 6.5',
  reply: 'M9.5 5.5L4 11l5.5 5.5M4 11h9.5a6.5 6.5 0 0 1 6.5 6.5v1',
  photo: 'M4 7.5h3.6L9.2 5h5.6l1.6 2.5H20V19H4zM12 16.2a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z',
  cat: 'M4.5 3.8L9.6 8h4.8l5.1-4.2v9.6L14.6 19H9.4l-4.9-5.6zM9.2 11.8v1.4M14.8 11.8v1.4'
};

export type IconName = keyof typeof P;

interface Props extends Omit<SVGProps<SVGSVGElement>, 'stroke'> {
  name: IconName;
  size?: number;
  filled?: boolean;
  stroke?: number;
}

export function Icon({ name, size = 24, filled = false, stroke = 2, ...rest }: Props) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      <path d={P[name]} />
    </svg>
  );
}

export function PlayIcon({ size = 12, on = false }: { size?: number; on?: boolean }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d={on ? 'M1 0h3.6v12H1zM7.4 0H11v12H7.4z' : 'M1.5 0l10 6-10 6z'} fill="currentColor" />
    </svg>
  );
}

export function GoogleIcon() {
  return (
    <svg className="ic" width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
  );
}
