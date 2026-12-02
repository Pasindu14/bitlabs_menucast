/** Italian copy for the hours area. Plain Italian, second person (tu), no technical words. */
const DAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
/** "il martedì", "la domenica" — index 0 is Sunday, as in the schedule. */
const theDay = (index: number) => `${index === 0 ? 'la' : 'il'} ${DAYS[index]}`;
/** "12" for 12:00, "12:30" otherwise: short hours read faster in a summary. */
const short = (time: string) => time.endsWith(':00') ? String(Number(time.slice(0, 2))) : time;

export const hours = {
  eyebrow: 'Il mio locale · Orari',
  title: 'Orari',
  /** "Fuso orario Europe/Rome · fuori orario gli schermi restano neri ma accesi, e riprendono da soli" */
  facts: (timezone: string) => `Fuso orario ${timezone} · fuori orario gli schermi restano neri ma accesi, e riprendono da soli`,
  factsOff: 'Orari spenti · gli schermi restano accesi tutto il giorno',
  save: (screens: number) => screens ? `Salva e invia a ${screens === 1 ? '1 schermo' : `${screens} schermi`}` : 'Salva gli orari',
  saving: 'Invio in corso…',
  discard: 'Annulla le modifiche',

  master: {
    label: 'Spegni gli schermi fuori orario',
    on: 'Fuori orario gli schermi diventano neri. All’apertura ripartono da soli.',
    off: 'Spento: gli schermi restano accesi tutto il giorno. Accendilo per usare gli orari.',
  },
  timezone: {
    label: 'Fuso orario',
    options: { 'Europe/Rome': 'Italia (Roma)', 'Asia/Colombo': 'Sri Lanka (Colombo)' } as Record<string, string>,
  },

  week: {
    title: 'Ogni settimana',
    /** Column label above the weekday names. */
    day: 'Giorno',
    copy: (day: number) => `Copia ${theDay(day)} su tutti`,
    ticks: ['00', '06:00', '12:00', '18:00', '24'],
    closed: 'Riposo settimanale',
    allDay: 'Tutto il giorno',
    overnight: 'Oltre la mezzanotte',
    /** "Dalle 12 alle 23" */
    range: (open: string, close: string) => `Dalle ${short(open)} alle ${short(close)}`,
    /** Block label: "12:00 – 23:00" or "19:00 → 00:30" when it closes after midnight. */
    block: (open: string, close: string, overnight: boolean) => overnight ? `${open} → ${close}` : `${open} – ${close}`,
    spill: (close: string) => `Fino alle ${close} dalla sera prima`,
    edit: (day: string) => `Cambia l’orario di ${day.toLowerCase()}`,
  },

  day: {
    open: 'Aperto',
    closed: 'Chiuso',
    opens: 'Apre alle',
    closes: 'Chiude alle',
    hint: 'Se chiudi dopo mezzanotte, metti l’ora di chiusura e basta: per esempio 19:00 → 00:30. Stessa ora = aperto tutto il giorno.',
    copyAll: 'Copia su tutti i giorni',
    done: 'Fatto',
  },

  restart: {
    /** "Ogni notte alle 04:00 le TV si riavviano per restare veloci: due secondi, anche senza internet." */
    on: (time: string) => `Ogni notte alle ${time} le TV si riavviano per restare veloci: due secondi, anche senza internet.`,
    off: 'Il riavvio notturno è spento. Le TV restano più veloci se si riavviano una volta al giorno.',
    toggle: 'Riavvio notturno',
    time: 'Ora del riavvio',
    /** "All’ora scelta il locale è aperto (lunedì, martedì e altri 3). Scegli un’ora in cui sei chiuso." */
    clash: (when: string[]) => `All’ora scelta il locale è aperto (${when.length > 3 ? `${when.slice(0, 3).join(', ')} e altri ${when.length - 3}` : when.join(', ')}). Scegli un’ora in cui sei chiuso.`,
  },

  calendar: {
    previous: 'Mese precedente',
    next: 'Mese successivo',
    legendClosed: 'Chiuso',
    legendSpecial: 'Orario speciale',
  },

  special: {
    title: 'Giorni speciali',
    empty: 'Nessun giorno speciale. Aggiungi le chiusure per ferie o le sere con un orario diverso.',
    closed: 'Chiuso',
    /** "19–02" */
    hours: (open: string, close: string) => `${open.slice(0, 2)}${open.endsWith(':00') ? '' : open.slice(2)}–${close.slice(0, 2)}${close.endsWith(':00') ? '' : close.slice(2)}`,
    remove: 'Togli',
    removeLabel: (date: string) => `Togli ${date}`,
    edit: (date: string) => `Cambia ${date}`,
    addClosed: 'Aggiungi una chiusura',
    addHours: 'Orario speciale',
    addHoliday: 'Chiuso per ferie…',
    past: 'passato',
  },

  pickDay: 'Scegli un giorno',

  /** The dialog for one special day, opened from the calendar or the buttons. */
  dayDialog: {
    title: 'Giorno speciale',
    text: 'Vale solo per quel giorno, poi tornano gli orari di ogni settimana.',
    date: 'Giorno',
    kind: 'Quel giorno',
    closed: 'Chiuso tutto il giorno',
    hours: 'Aperto con un orario diverso',
    save: 'Aggiungi',
    update: 'Applica',
    remove: 'Togli il giorno speciale',
  },
  holidayDialog: {
    title: 'Chiuso per ferie',
    text: 'Ogni giorno del periodo diventa una chiusura. Gli schermi restano neri e ripartono da soli al rientro.',
    from: 'Dal',
    to: 'Al',
    save: (days: number) => days > 0 ? `Chiudi ${days === 1 ? '1 giorno' : `${days} giorni`}` : 'Chiudi',
  },

  /** Italian public holidays, shown beside a special day. Only names, never added by themselves. */
  holidays: {
    '01-01': 'Capodanno', '01-06': 'Epifania', '04-25': 'Festa della Liberazione', '05-01': 'Festa del lavoro', '06-02': 'Festa della Repubblica',
    '08-15': 'Ferragosto', '11-01': 'Ognissanti', '12-08': 'Immacolata', '12-24': 'Vigilia di Natale', '12-25': 'Natale', '12-26': 'Santo Stefano', '12-31': 'San Silvestro',
  } as Record<string, string>,
  easter: 'Pasqua',
  easterMonday: 'Pasquetta',

  errors: {
    title: 'Controlla gli orari',
    times: 'Metti l’ora di apertura e di chiusura per ogni giorno aperto.',
    date: 'Scegli il giorno di ogni giorno speciale.',
    timezone: 'Scegli il fuso orario del locale.',
    range: 'La fine delle ferie deve venire dopo l’inizio.',
    tooMany: (max: number) => `Puoi avere al massimo ${max} giorni speciali. Togli quelli passati e riprova.`,
    duplicate: 'Quel giorno ha già un orario speciale: cambialo dall’elenco.',
  },
};
