import type { Schedule } from './types';

/** Screens reload once a day to clear memory that TV browsers leak during long video playback. */
export const DEFAULT_RESTART = { enabled: true, time: '04:00' };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

/** Same rule as the player's isBusinessOpen: open is inclusive, close exclusive, equal times mean all day. */
function covers(hours: { enabled: boolean; open: string; close: string } | undefined, minute: number, sameDay: boolean) {
  if (!hours?.enabled) return false;
  const open = toMinutes(hours.open), close = toMinutes(hours.close);
  if (sameDay) return open === close || (open < close ? minute >= open && minute < close : minute >= open);
  return open > close && minute < close; // overnight hours spilling over from the previous day
}

/**
 * Lists the days (or holiday dates) on which the nightly restart would land inside business hours.
 * An empty list means the restart always happens while the screens are dark.
 */
export function restartClashes(schedule: Schedule): string[] {
  const restart = schedule.restart ?? DEFAULT_RESTART;
  if (!schedule.enabled || !restart.enabled) return [];
  const minute = toMinutes(restart.time);
  const clashes = DAYS.filter((_, day) => covers(schedule.days[day], minute, true) || covers(schedule.days[(day + 6) % 7], minute, false));
  for (const exception of schedule.exceptions) {
    if (!exception.closed && exception.date && covers({ enabled: true, open: exception.open, close: exception.close }, minute, true)) clashes.push(exception.date);
  }
  return clashes;
}

export function restartClashMessage(schedule: Schedule) {
  const clashes = restartClashes(schedule);
  if (!clashes.length) return undefined;
  const list = clashes.length > 3 ? `${clashes.slice(0, 3).join(', ')} and ${clashes.length - 3} more` : clashes.join(', ');
  return `The restart time falls inside business hours on ${list}. Pick a time when the restaurant is closed.`;
}
