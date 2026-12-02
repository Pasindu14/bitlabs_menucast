/** English copy for the hours area. Plain English, second person, no technical words. */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "Tuesday" — index 0 is Sunday, as in the schedule. English needs no article. */
const theDay = (index: number) => DAYS[index];
/** "Monday, Tuesday and Friday" */
const list = (items: string[]) => items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items.join('');

export const hours = {
  eyebrow: 'My restaurant · Hours',
  title: 'Hours',
  /** "Time zone Europe/Rome · outside opening hours the screens go dark but stay on, and start again by themselves" */
  facts: (timezone: string) => `Time zone ${timezone} · outside opening hours the screens go dark but stay on, and start again by themselves`,
  factsOff: 'Hours off · screens stay on all day',
  save: (screens: number) => screens ? `Save and send to ${screens === 1 ? '1 screen' : `${screens} screens`}` : 'Save hours',
  saving: 'Sending…',
  discard: 'Discard changes',

  master: {
    label: 'Turn screens off outside opening hours',
    on: 'Outside opening hours the screens go dark. They start again by themselves when you open.',
    off: 'Off: screens stay on all day. Turn it on to use opening hours.',
  },
  timezone: {
    label: 'Time zone',
    options: { 'Europe/Rome': 'Italy (Rome)', 'Asia/Colombo': 'Sri Lanka (Colombo)' } as Record<string, string>,
  },

  week: {
    title: 'Every week',
    /** Column label above the weekday names. */
    day: 'Day',
    copy: (day: number) => `Copy ${theDay(day)} to every day`,
    ticks: ['00', '06:00', '12:00', '18:00', '24'],
    closed: 'Closed for the day',
    allDay: 'All day',
    overnight: 'Past midnight',
    /** "12:00–23:00" */
    range: (open: string, close: string) => `${open}–${close}`,
    /** Block label: "12:00 – 23:00" or "19:00 → 00:30" when it closes after midnight. */
    block: (open: string, close: string, overnight: boolean) => overnight ? `${open} → ${close}` : `${open} – ${close}`,
    spill: (close: string) => `Until ${close} from the night before`,
    edit: (day: string) => `Change ${day} hours`,
  },

  day: {
    open: 'Open',
    closed: 'Closed',
    opens: 'Opens at',
    closes: 'Closes at',
    hint: 'If you close after midnight, just set the closing time, for example 19:00 → 00:30. Same time twice = open all day.',
    copyAll: 'Copy to every day',
    done: 'Done',
  },

  restart: {
    /** "Every night at 04:00 the TVs restart to stay fast: two seconds, even without internet." */
    on: (time: string) => `Every night at ${time} the TVs restart to stay fast: two seconds, even without internet.`,
    off: 'The night restart is off. TVs stay faster if they restart once a day.',
    toggle: 'Night restart',
    time: 'Restart time',
    /** "The venue is open at that time (Monday, Tuesday and 3 more). Pick a time when you're closed." */
    clash: (when: string[]) => `The venue is open at that time (${when.length > 3 ? `${when.slice(0, 3).join(', ')} and ${when.length - 3} more` : list(when)}). Pick a time when you’re closed.`,
  },

  calendar: {
    previous: 'Previous month',
    next: 'Next month',
    legendClosed: 'Closed',
    legendSpecial: 'Special hours',
  },

  special: {
    title: 'Special days',
    empty: 'No special days. Add holiday closures or evenings with different hours.',
    closed: 'Closed',
    /** "19–02" */
    hours: (open: string, close: string) => `${open.slice(0, 2)}${open.endsWith(':00') ? '' : open.slice(2)}–${close.slice(0, 2)}${close.endsWith(':00') ? '' : close.slice(2)}`,
    remove: 'Remove',
    removeLabel: (date: string) => `Remove ${date}`,
    edit: (date: string) => `Change ${date}`,
    addClosed: 'Add a closure',
    addHours: 'Special hours',
    addHoliday: 'Closed for holidays…',
    past: 'past',
  },

  pickDay: 'Pick a day',

  /** The dialog for one special day, opened from the calendar or the buttons. */
  dayDialog: {
    title: 'Special day',
    text: 'Only for that day, then your weekly hours come back.',
    date: 'Day',
    kind: 'On that day',
    closed: 'Closed all day',
    hours: 'Open with different hours',
    save: 'Add',
    update: 'Apply',
    remove: 'Remove the special day',
  },
  holidayDialog: {
    title: 'Closed for holidays',
    text: 'Every day in the period becomes a closure. Screens stay dark and start again by themselves when you’re back.',
    from: 'From',
    to: 'To',
    save: (days: number) => days > 0 ? `Close ${days === 1 ? '1 day' : `${days} days`}` : 'Close',
  },

  /** Italian public holidays, shown beside a special day. Only names, never added by themselves. */
  holidays: {
    '01-01': 'New Year’s Day', '01-06': 'Epiphany', '04-25': 'Liberation Day', '05-01': 'Labour Day', '06-02': 'Republic Day',
    '08-15': 'Ferragosto', '11-01': 'All Saints’ Day', '12-08': 'Immaculate Conception', '12-24': 'Christmas Eve', '12-25': 'Christmas Day', '12-26': 'St Stephen’s Day', '12-31': 'New Year’s Eve',
  } as Record<string, string>,
  easter: 'Easter',
  easterMonday: 'Easter Monday',

  errors: {
    title: 'Check your hours',
    times: 'Set an opening and closing time for every open day.',
    date: 'Pick a date for every special day.',
    timezone: 'Pick the venue’s time zone.',
    range: 'The holiday has to end after it starts.',
    tooMany: (max: number) => `You can have up to ${max} special days. Remove past ones and try again.`,
    duplicate: 'That day already has special hours. Change it from the list.',
  },
};
