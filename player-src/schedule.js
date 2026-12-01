// Shared with the real player and the schedule tests. Sunday = 0.
import './polyfills.js';
export function isBusinessOpen(schedule, now = new Date()) {
  if (!schedule || !schedule.enabled) return true;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: schedule.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(now).map(p => [p.type, p.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(parts.weekday);
  const previous = new Date(`${date}T12:00:00Z`); previous.setUTCDate(previous.getUTCDate() - 1);
  const previousDate = previous.toISOString().slice(0, 10);
  const minute = Number(parts.hour) * 60 + Number(parts.minute);
  const minutes = value => Number(value.split(':')[0]) * 60 + Number(value.split(':')[1]);
  const todayException = (schedule.exceptions || []).find(e => e.date === date);
  if (todayException?.closed) return false;
  const getHours = (key, day) => {
    const exception = (schedule.exceptions || []).find(e => e.date === key);
    return exception ? { enabled: !exception.closed, open: exception.open, close: exception.close } : schedule.days[day];
  };
  const today = getHours(date, weekday); const yesterday = getHours(previousDate, (weekday + 6) % 7);
  if (today?.enabled) {
    const open = minutes(today.open), close = minutes(today.close);
    if (open === close || (open < close ? minute >= open && minute < close : minute >= open)) return true;
  }
  if (yesterday?.enabled) { const open = minutes(yesterday.open), close = minutes(yesterday.close); if (open > close && minute < close) return true; }
  return false;
}

// Nightly restart: reload the player once a day to clear memory TV browsers leak during long playback.
export const DEFAULT_RESTART = { enabled: true, time: '04:00' };
const RESTART_WINDOW_MINUTES = 30;
/**
 * Returns a key for today's restart window (the restaurant-local date it started on) while inside it, otherwise null.
 * The player stores the key so it restarts at most once per window.
 */
export function restartWindowKey(schedule, now = new Date()) {
  const restart = (schedule && schedule.restart) || DEFAULT_RESTART;
  if (!restart.enabled) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: (schedule && schedule.timezone) || undefined, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(p => [p.type, p.value]));
  const minute = Number(parts.hour) * 60 + Number(parts.minute);
  const target = Number(restart.time.split(':')[0]) * 60 + Number(restart.time.split(':')[1]);
  if ((minute - target + 1440) % 1440 >= RESTART_WINDOW_MINUTES) return null;
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  if (minute >= target) return date;
  // The window crossed midnight: it belongs to the previous day.
  const previous = new Date(`${date}T12:00:00Z`); previous.setUTCDate(previous.getUTCDate() - 1);
  return previous.toISOString().slice(0, 10);
}
