export type UserId = 'deandra' | 'alex';

export interface User {
  id: UserId;
  name: string;
  initial: string;
}

export type Shape = 'circle' | 'bar' | 'arch' | 'inset' | 'half' | 'dot' | 'stripes' | 'ring' | 'diag';

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: string;
  cover: { bg: string; fg: string; shape: Shape };
}

export interface Like {
  userId: UserId;
  at: string;
}

export interface Log {
  id: string;
  userId: UserId;
  albumId: string;
  /** The day this log counts for (YYYY-MM-DD). */
  date: string;
  /** When it was saved (ISO, local time). */
  createdAt: string;
  rating: number;
  review: string;
  favTrack: string;
  relisten: boolean;
  likes: Like[];
}

export interface Comment {
  id: string;
  logId: string;
  userId: UserId;
  text: string;
  createdAt: string;
}

export type RecStatus = 'pending' | 'saved' | 'logged' | 'passed';

export interface Rec {
  id: string;
  from: UserId;
  to: UserId;
  albumId: string;
  note: string;
  createdAt: string;
  status: RecStatus;
}

export type LaterSource = 'self' | 'feed' | 'rec';

export interface LaterItem {
  id: string;
  userId: UserId;
  albumId: string;
  addedAt: string;
  source: LaterSource;
  scheduledFor: string | null;
}

export interface Settings {
  reminder: string;
  notifyLogs: boolean;
  notifyPicks: boolean;
  notifySocial: boolean;
}

export type Dataset = 'full' | 'empty';

export interface State {
  version: 1;
  signedIn: boolean;
  me: UserId;
  dataset: Dataset;
  /** Demo clock: the fake "now" when the data was last saved. */
  clock: string;
  logs: Log[];
  comments: Comment[];
  recs: Rec[];
  later: LaterItem[];
  /** `${viewer}:${logId}` for ratings the viewer has revealed. */
  revealed: string[];
  lastSeen: Record<UserId, string>;
  settings: Record<UserId, Settings>;
}

export type NotificationKind = 'rec' | 'log' | 'like' | 'comment';

export interface Notification {
  id: string;
  kind: NotificationKind;
  at: string;
  albumId: string;
  logId?: string;
  recId?: string;
  text?: string;
}
