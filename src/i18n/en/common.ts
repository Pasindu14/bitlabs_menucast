/** Words and formats shared by every page. Time zone Europe/Rome, 24 h times, "4 of 6 files", "€12.50". */
const LOCALE = 'en-GB';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const common = {
  locale: LOCALE,
  cancel: 'Cancel',
  close: 'Close',
  back: 'Back',
  next: 'Next',
  save: 'Save',
  saving: 'Saving…',
  remove: 'Remove',
  edit: 'Edit',
  change: 'Change',
  retry: 'Try again',
  loading: 'Loading…',
  search: 'Search',
  clearSearch: 'Clear search',
  showAll: 'Show all',
  all: 'All',
  more: 'More actions',
  noMatch: (what: string, query: string) => query ? `No results for “${query}” in ${what}.` : `Nothing in this filter.`,
  /** "4 of 6 files" */
  filesOf: (done: number, total: number) => `${done} of ${total} ${total === 1 ? 'file' : 'files'}`,
  count: (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`,
  screens: (n: number) => `${n} ${n === 1 ? 'screen' : 'screens'}`,
  /** "1.8 MB" with a decimal point. */
  bytes: (bytes: number) => bytes < 1048576
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1048576).toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`,
  /** "€12.50" */
  price: (euros: number) => `€${euros.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  /** "Wednesday 2 December" */
  longDate: (at: Date | string, timeZone = 'Europe/Rome') => new Date(at).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', timeZone }),
  /** "2 Dec" */
  shortDate: (at: Date | string, timeZone = 'Europe/Rome') => new Date(at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', timeZone }).replace('.', ''),
  /** "12:04" */
  time: (at: Date | string, timeZone = 'Europe/Rome') => new Date(at).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }),
  /** "for 14 minutes", "for 2 hours", "for 3 days" — how long something has been true. */
  since: (minutes: number) => minutes < 1 ? 'just now'
    : minutes < 60 ? `for ${plural(minutes, 'minute', 'minutes')}`
    : minutes < 1440 ? `for ${plural(Math.floor(minutes / 60), 'hour', 'hours')}`
    : `for ${plural(Math.floor(minutes / 1440), 'day', 'days')}`,
  /** "14 min", "2 hours", "2 days" — short form for list columns. */
  ago: (minutes: number) => minutes < 1 ? 'just now'
    : minutes < 60 ? `${minutes} min`
    : minutes < 1440 ? plural(Math.floor(minutes / 60), 'hour', 'hours')
    : plural(Math.floor(minutes / 1440), 'day', 'days'),
  /** "5 min ago" */
  agoLong: (minutes: number) => minutes < 1 ? 'just now'
    : minutes < 60 ? `${minutes} min ago`
    : minutes < 1440 ? `${plural(Math.floor(minutes / 60), 'hour', 'hours')} ago`
    : `${plural(Math.floor(minutes / 1440), 'day', 'days')} ago`,
  weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  /** Monday first, as European calendars are. */
  weekdaysFromMonday: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  errors: {
    unreachable: 'The server isn’t answering. Check your connection and try again.',
    failed: 'That didn’t work. Try again.',
    notLoaded: 'The venue didn’t load.',
    noServer: 'The server isn’t answering.',
  },
  offline: {
    banner: 'You’re offline. You’re seeing the last data that loaded; changes need a connection. Your screens keep playing.',
    refreshFailed: 'Couldn’t refresh. You’re seeing the last data that loaded.',
  },
};
