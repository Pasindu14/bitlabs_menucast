/* GENERATED from player-src by tools/build-player.mjs. Do not edit. */
import "./polyfills.js";
export function isBusinessOpen(schedule, now = /* @__PURE__ */ new Date()) {
  if (!schedule || !schedule.enabled) return true;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: schedule.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short"
  }).formatToParts(now).map((p) => [p.type, p.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  const previous = /* @__PURE__ */ new Date(`${date}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const previousDate = previous.toISOString().slice(0, 10);
  const minute = Number(parts.hour) * 60 + Number(parts.minute);
  const minutes = (value) => Number(value.split(":")[0]) * 60 + Number(value.split(":")[1]);
  const todayException = (schedule.exceptions || []).find((e) => e.date === date);
  if (todayException == null ? void 0 : todayException.closed) return false;
  const getHours = (key, day) => {
    const exception = (schedule.exceptions || []).find((e) => e.date === key);
    return exception ? { enabled: !exception.closed, open: exception.open, close: exception.close } : schedule.days[day];
  };
  const today = getHours(date, weekday);
  const yesterday = getHours(previousDate, (weekday + 6) % 7);
  if (today == null ? void 0 : today.enabled) {
    const open = minutes(today.open), close = minutes(today.close);
    if (open === close || (open < close ? minute >= open && minute < close : minute >= open)) return true;
  }
  if (yesterday == null ? void 0 : yesterday.enabled) {
    const open = minutes(yesterday.open), close = minutes(yesterday.close);
    if (open > close && minute < close) return true;
  }
  return false;
}
export const DEFAULT_RESTART = { enabled: true, time: "04:00" };
const RESTART_WINDOW_MINUTES = 30;
export function restartWindowKey(schedule, now = /* @__PURE__ */ new Date()) {
  const restart = schedule && schedule.restart || DEFAULT_RESTART;
  if (!restart.enabled) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: schedule && schedule.timezone || void 0,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now).map((p) => [p.type, p.value]));
  const minute = Number(parts.hour) * 60 + Number(parts.minute);
  const target = Number(restart.time.split(":")[0]) * 60 + Number(restart.time.split(":")[1]);
  if ((minute - target + 1440) % 1440 >= RESTART_WINDOW_MINUTES) return null;
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  if (minute >= target) return date;
  const previous = /* @__PURE__ */ new Date(`${date}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  return previous.toISOString().slice(0, 10);
}
