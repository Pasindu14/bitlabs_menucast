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
