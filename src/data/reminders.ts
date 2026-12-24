// What each daily reminder says, or null when it shouldn't be sent. The Cloud Functions in functions/
// send them at each person's times. Both open Today, where today's album is rated right on its card.
import type { Album, Settings } from './types';

export type ReminderSlot = 'morning' | 'evening';

export interface ReminderDay {
  /** The album on today, rated or not. */
  album: Pick<Album, 'title'> | null;
  /** Today has a rated log. */
  rated: boolean;
}

export function reminderFor(slot: ReminderSlot, settings: Settings, day: ReminderDay): string | null {
  if (day.rated) return null;
  if (slot === 'morning') {
    if (!settings.morningOn) return null;
    return day.album ? `Today: ${day.album.title}` : 'What are you listening to today?';
  }
  if (!settings.eveningOn) return null;
  return day.album ? `How was ${day.album.title}?` : 'What did you listen to today?';
}
